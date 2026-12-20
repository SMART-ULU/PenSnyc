using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;

namespace PenSync
{
    /// <summary>Proqramın bütün hissələrini idarə edir.</summary>
    public sealed class AppController
    {
        public Settings Settings { get; private set; }
        public Board Board { get; private set; }
        public OverlayWindow Overlay { get; private set; }
        public ToolbarWindow Toolbar { get; private set; }
        private DockWindow _dock;
        private PageStripWindow _strip;
        private TaskbarHost _host;
        public bool DesktopMode { get; private set; }

        private ScreenRecorder _rec;
        private DispatcherTimer _recTimer;
        private bool _exiting;
        private int _symbolCount;

        // ==================================================================
        public void Start(bool dockOnly)
        {
            Settings = Settings.Load();
            Lang.Load(Settings.Language);
            ShapeElement.AnglesVisible = Settings.ShowAngles;

            Board = new Board { PenOnly = Settings.PenOnly };
            try { Board.SetColor((Color)ColorConverter.ConvertFromString(Settings.PenColor)); } catch { }
            Board.SetThickness(Settings.Thickness);
            Board.SetBrush(Settings.Brush);
            Board.SetOpacity(Settings.Opacity);
            Board.HoldToLine = Settings.HoldToLine;
            Board.Recognize = Settings.Recognize;
            Board.GridSnapEnabled = Settings.GridSnap;
            Board.EraserSize = Settings.EraserSize;
            Board.EraseWholeStroke = Settings.EraseMode == 1;
            Board.BgScale = Settings.BgScale;
            try { if (!string.IsNullOrEmpty(Settings.BgColor)) Board.BgColor = (Color)ColorConverter.ConvertFromString(Settings.BgColor); } catch { }
            Board.StrokeCollectedHook = s => { if (Settings.RulerSnap) Overlay.SnapStrokeToRuler(s); };
            Board.StateChanged += () => Toolbar?.Refresh();
            Board.OcrRegionSelected += r => _ = RunOcrAsync(r);

            Overlay = new OverlayWindow(Board);
            Overlay.PreviewKeyDown += (s, e) => HandleKey(e);
            Overlay.Activated += (s, e) => { if (_dock != null) Native.BringTopmost(_dock); if (!DesktopMode) Native.SetClickThrough(Overlay, false); if (Settings.YieldToOtherApps) RestoreTopmost(); };
            Overlay.Deactivated += (s, e) => YieldIfEnabled();
            // Lövhəyə toxunanda açıq rəng paneli bağlanır, amma toxunuş "udulmur" — xətt dərhal çəkilir
            Overlay.PreviewMouseDown += (s, e) => Toolbar?.CloseColorPanel();
            Overlay.PreviewStylusDown += (s, e) => Toolbar?.CloseColorPanel();

            // Lövhə bir dəfə görünməz açılır ki, alətlər paneli ona "bağlana" bilsin
            Overlay.PlaceOn(DefaultMonitor());
            Overlay.Opacity = 0;
            Overlay.Show();
            Overlay.Hide();
            Overlay.Opacity = 1;

            Toolbar = new ToolbarWindow(this) { Owner = Overlay };
            Toolbar.SizeChanged += (s, e) => ClampToolbar();
            Toolbar.Activated += (s, e) => { if (Settings.YieldToOtherApps) RestoreTopmost(); };
            Toolbar.Deactivated += (s, e) => YieldIfEnabled();
            _strip = new PageStripWindow(this) { Owner = Overlay };
            Board.StateChanged += () => _strip?.ScheduleRefresh();

            _dock = new DockWindow();
            _dock.Clicked += Toggle;
            _dock.Moved += SaveDockPosition;
            _dock.ContextMenu = BuildDockMenu();
            _dock.SourceInitialized += (s, e) => PlaceDock();

            _host = new TaskbarHost();
            _host.Activated2 += Toggle;
            _host.Hotkey += Toggle;
            _host.CloseRequested += Exit;

            _host.Show();
            _dock.Show();
            ApplyCaptureExclusion();

            Toolbar.Refresh();
            Board.ViewChanged += () => Toolbar?.Refresh();
            if (!dockOnly) ShowBoard();
            if ((DateTime.Now - Settings.LastUpdateCheck).TotalHours > 24)
                Overlay.Dispatcher.BeginInvoke(new Action(async () => { await Task.Delay(5000); await CheckUpdateAsync(false); }));
        }

        private ContextMenu BuildDockMenu()
        {
            var cm = new ContextMenu();
            void Add(string h, Action a) { var mi = new MenuItem { Header = Lang.T(h) }; mi.Click += (s, e) => a(); cm.Items.Add(mi); }
            Add("✏  Qələmi aç / bağla   (Ctrl+Alt+P)", Toggle);
            Add("⏺  Video qeydi başlat / dayandır", () => { if (!Overlay.IsVisible) ShowBoard(); ToggleRecording(); });
            Add("✂  Ekrandan sahə kəs", () => { if (!Overlay.IsVisible) ShowBoard(); Snip(); });
            cm.Items.Add(new Separator());
            var auto = new MenuItem { Header = Lang.T("🚀  Windows ilə birlikdə açılsın"), IsCheckable = true };
            auto.Click += (s, e) => Settings.StartWithWindows = auto.IsChecked;
            cm.Items.Add(auto);
            cm.Opened += (s, e) => auto.IsChecked = Settings.StartWithWindows;
            Add("❓  Kömək", ShowHelp);
            cm.Items.Add(new Separator());
            Add("❌  Proqramdan çıx", Exit);
            return cm;
        }

        private Native.Monitor DefaultMonitor()
        {
            var mons = Native.GetMonitors();
            return mons.FirstOrDefault(m => m.Primary) ?? mons.FirstOrDefault() ?? Native.MonitorAtCursor();
        }

        private void PlaceDock()
        {
            int x = Settings.DockX, y = Settings.DockY;
            if (x == int.MinValue || !Native.IsOnAnyMonitor(x + 10, y + 10))
            {
                var m = DefaultMonitor();
                x = m.Work.Left + (int)(4 * m.Scale);
                y = m.Work.Top + (m.Work.Height - (int)(62 * m.Scale)) / 2;
            }
            Native.MoveWindowPx(_dock, x, y);
        }

        private void SaveDockPosition()
        {
            var r = Native.WindowRect(_dock);
            Settings.DockX = r.Left; Settings.DockY = r.Top;
            Settings.Save();
        }

        public void SaveToolbarPosition()
        {
            if (Toolbar == null || !Toolbar.IsVisible) return;
            var r = Native.WindowRect(Toolbar);
            Settings.ToolbarX = r.Left; Settings.ToolbarY = r.Top;
            Settings.Save();
        }

        private Native.Monitor MonitorOfDock()
        {
            if (_dock == null || !_dock.IsVisible) return DefaultMonitor();
            var r = Native.WindowRect(_dock);
            return Native.MonitorAt(r.Left + r.Width / 2, r.Top + r.Height / 2);
        }

        public void ApplyCaptureExclusion()
        {
            bool ex = Settings.HideToolbarInRecording;
            if (Toolbar != null) Native.ExcludeFromCapture(Toolbar, ex);
            if (_dock != null) Native.ExcludeFromCapture(_dock, ex);
            if (_strip != null && _strip.IsVisible) Native.ExcludeFromCapture(_strip, ex);
        }

        // ==================================================================
        // Lövhəni göstər / gizlət
        // ==================================================================
        public void ShowBoard()
        {
            var mon = MonitorOfDock();
            Overlay.PlaceOn(mon);
            if (!Overlay.IsVisible) Overlay.Show();
            Native.PlacePixels(Overlay, mon.Work);
            bool first = !Toolbar.IsVisible;
            Toolbar.Show();
            Toolbar.UpdateMaxSize();
            if (first) PlaceToolbar(mon);
            ClampToolbar();
            if (Settings.ShowPageStrip) ShowPageStrip();
            SetDesktopMode(false);
            Native.SetClickThrough(Overlay, false);
            SetTool(Tool.Pen);
            Overlay.Activate();
            Board.Ink.Focus();
            ApplyCaptureExclusion();
            _dock.SetActive(true);
            Native.BringTopmost(_dock);
        }

        private void PlaceToolbar(Native.Monitor mon)
        {
            Toolbar.UpdateLayout();
            int x = (int)Settings.ToolbarX, y = (int)Settings.ToolbarY;
            bool valid = !double.IsNaN(Settings.ToolbarX) && !double.IsNaN(Settings.ToolbarY) && mon.Bounds.Contains(x + 20, y + 10);
            if (!valid)
            {
                int w = (int)(Toolbar.ActualWidth * mon.Scale);
                x = mon.Work.Left + Math.Max(0, (mon.Work.Width - w) / 2);
                y = mon.Work.Top + (int)(4 * mon.Scale);
            }
            Native.MoveWindowPx(Toolbar, x, y);
        }

        /// <summary>Alətlər paneli heç vaxt ekrandan kənara çıxmasın (bağlama düymələri görünsün).</summary>
        private void ClampToolbar()
        {
            if (Toolbar == null || !Toolbar.IsVisible || Overlay?.Monitor == null) return;
            var w = Overlay.Monitor.Work;
            var r = Native.WindowRect(Toolbar);
            int x = r.Left, y = r.Top;
            if (r.Right > w.Right) x = w.Right - r.Width;
            if (r.Bottom > w.Bottom) y = w.Bottom - r.Height;
            if (x < w.Left) x = w.Left;
            if (y < w.Top) y = w.Top;
            if (x != r.Left || y != r.Top) Native.MoveWindowPx(Toolbar, x, y);
        }

        public void HideBoard()
        {
            if (DesktopMode) SetDesktopMode(false);
            Board.Ink.Select(new StrokeCollection());
            SaveToolbarPosition();
            _strip.Hide();
            Toolbar.Hide();
            Overlay.Hide();
            _dock.SetActive(false);
        }

        public void Toggle()
        {
            if (Overlay.IsVisible) HideBoard(); else ShowBoard();
        }

        public void FocusOverlay() => Overlay.Activate();

        public void SetDesktopMode(bool on)
        {
            DesktopMode = on;
            Native.SetClickThrough(Overlay, on);
            Board.SetSeeThrough(on);
            if (on) Board.Ink.Select(new StrokeCollection());
            Toolbar?.Refresh();
        }

        // Başqa proqram aktiv olanda PenSync "həmişə üstdə"dən çıxır (istəyə bağlı — Settings.YieldToOtherApps)
        private bool IsOurWindow(IntPtr h)
        {
            if (h == IntPtr.Zero) return false;
            foreach (var w in new Window[] { Overlay, Toolbar, _dock, _strip, _timer })
                if (w != null && Native.Hwnd(w) == h) return true;
            return false;
        }
        private void YieldIfEnabled()
        {
            if (!Settings.YieldToOtherApps || Overlay == null) return;
            // Deaktivləşmədən sonra ön plandakı pəncərə dəqiqləşsin deyə bir az gözləyirik
            Overlay.Dispatcher.BeginInvoke(new Action(() =>
            {
                if (!Settings.YieldToOtherApps) return;
                if (IsOurWindow(Native.GetForegroundWindow())) return;   // öz pəncərəmizə keçdiksə qalırıq
                Native.SetNotTopmost(Overlay);
                if (Toolbar != null) Native.SetNotTopmost(Toolbar);
                if (_dock != null) Native.SetNotTopmost(_dock);
            }), System.Windows.Threading.DispatcherPriority.Background);
        }
        private void RestoreTopmost()
        {
            if (Overlay != null && Overlay.IsVisible) Native.BringTopmost(Overlay);
            if (Toolbar != null && Toolbar.IsVisible) Native.BringTopmost(Toolbar);
            if (_dock != null && _dock.IsVisible) Native.BringTopmost(_dock);
        }
        public void ApplyYieldSetting() { if (!Settings.YieldToOtherApps) RestoreTopmost(); }

        // ==================================================================
        // Alətlər
        // ==================================================================
        public void SetTool(Tool t, string shape = null, string icon = null)
        {
            if (DesktopMode) SetDesktopMode(false);
            Board.SetTool(t, shape, icon);
            Toolbar.Refresh();
            Toolbar.UpdateSelectionPanels();
        }

        public void SetColor(Color c, bool addRecent = true)
        {
            c = Color.FromRgb(c.R, c.G, c.B);
            if (Board.Tool == Tool.Eraser || Board.Tool == Tool.Ocr) SetTool(Tool.Pen);
            Board.SetColor(c);
            Settings.PenColor = c.ToString();
            if (addRecent)
            {
                string hex = $"#{c.R:X2}{c.G:X2}{c.B:X2}";
                Settings.RecentColors = new[] { hex }.Concat((Settings.RecentColors ?? new List<string>()).Where(x => x != hex)).Take(10).ToList();
            }
            Settings.Save();
            Toolbar.Refresh();
        }

        public void SetBrush(string brush)
        {
            Board.SetBrush(brush);
            Settings.Brush = brush; Settings.Save();
            if (Board.Tool != Tool.Pen) SetTool(Tool.Pen);
            Toolbar.Refresh();
            if (brush == "laser") Toast("Lazer: yazı 1.5 saniyəyə yox olur — izah üçün");
        }

        public void SetOpacity(double o)
        {
            Board.SetOpacity(o);
            Settings.Opacity = Board.Opacity; Settings.Save();
            Toolbar.Refresh();
        }

        public void SetThicknessTo(double v)
        {
            Board.SetThickness(v);
            Settings.Thickness = Board.Thickness;
            Toolbar.Refresh();
        }

        public async void StartEyedropper()
        {
            try
            {
                var mon = Overlay.Monitor ?? MonitorOfDock();
                Toolbar.Hide(); _dock.Hide(); _strip.Hide();
                await Task.Delay(200);
                BitmapSource shot;
                try { shot = Native.CaptureScreen(mon.Bounds); }
                finally { _dock.Show(); Toolbar.Show(); if (Settings.ShowPageStrip && Overlay.IsVisible) _strip.Show(); }
                var w = new EyedropWindow(shot, mon);
                if (w.ShowDialog() == true && w.Picked.HasValue)
                {
                    SetColor(w.Picked.Value);
                    Toast($"Rəng götürüldü: #{w.Picked.Value.R:X2}{w.Picked.Value.G:X2}{w.Picked.Value.B:X2}");
                }
                Toolbar.OpenColorPanel();
            }
            catch (Exception ex) { ShowError(ex, "Rəng götürülmədi"); }
        }

        // ---- Spotlight / pərdə
        private CoverWindow _cover;
        public void ToggleSpotlight() => ToggleCoverMode(CoverWindow.Mode.Spot);
        public void ToggleCurtain() => ToggleCoverMode(CoverWindow.Mode.Curtain);

        private void ToggleCoverMode(CoverWindow.Mode mode)
        {
            var mon = Overlay.Monitor ?? MonitorOfDock();
            if (_cover != null && _cover.IsVisible && _cover.CurrentMode == mode) { _cover.Close(); _cover = null; }
            else if (_cover != null && _cover.IsVisible) _cover.SetMode(mode);
            else
            {
                _cover = new CoverWindow();
                _cover.Closed2 += () => { _cover = null; UpdateToggles(); };
                _cover.ShowOn(mon, mode);
                Toast(mode == CoverWindow.Mode.Spot ? "Spotlight: sürüşdürün, təkərlə böyüdün • 🔦 / Esc — bağla" : "Pərdə: aşağı-yuxarı dartın • ▤ / Esc — bağla");
            }
            Native.BringTopmost(Toolbar); Native.BringTopmost(_dock);
            UpdateToggles();
        }

        private MagnifierWindow _magnifier;
        public void ToggleMagnifier()
        {
            if (_magnifier != null) { _magnifier.Close(); _magnifier = null; }
            else
            {
                _magnifier = new MagnifierWindow();
                _magnifier.Show();
                Toast("Lupa: + / − — böyütmə dərəcəsi • 🔍 — bağla");
            }
            UpdateToggles();
        }

        private void UpdateToggles()
        {
            Toolbar?.SetToggle("spot", _cover != null && _cover.CurrentMode == CoverWindow.Mode.Spot);
            Toolbar?.SetToggle("curtain", _cover != null && _cover.CurrentMode == CoverWindow.Mode.Curtain);
            Toolbar?.SetToggle("magnifier", _magnifier != null);
        }

        public void CycleCover()
        {
            var mon = Overlay.Monitor ?? MonitorOfDock();
            if (_cover == null || !_cover.IsVisible)
            {
                _cover = new CoverWindow();
                _cover.Closed2 += () => _cover = null;
                _cover.ShowOn(mon, CoverWindow.Mode.Spot);
                Toast("Spotlight: sürüşdürün, təkərlə böyüdün • 🔦 — pərdə • Esc — bağla");
            }
            else if (_cover.CurrentMode == CoverWindow.Mode.Spot)
            {
                _cover.SetMode(CoverWindow.Mode.Curtain);
                Toast("Pərdə: aşağı-yuxarı dartın • 🔦 / Esc — bağla");
            }
            else { _cover.Close(); _cover = null; }
            Native.BringTopmost(Toolbar); Native.BringTopmost(_dock);
        }

        // ---- Taymer
        private TimerWindow _timer;
        public void ToggleTimer()
        {
            if (_timer == null) _timer = new TimerWindow();
            if (_timer.IsVisible) { _timer.Hide(); return; }
            _timer.Show();
            _timer.UpdateLayout();
            var m = Overlay.Monitor ?? MonitorOfDock();
            Native.MoveWindowPx(_timer, m.Work.Right - (int)((_timer.ActualWidth + 20) * m.Scale), m.Work.Top + (int)(90 * m.Scale));
            Native.BringTopmost(_timer);
        }

        // ---- Böyütmə
        public void ZoomBy(double f)
        {
            if (!Board.ZoomCenter2(f)) Toast("Böyütmə ağ / qara / dama lövhədə işləyir (şəffaf rejimdə yox)");
        }
        public void ResetZoom() { Board.ResetView(); }

        // ---- PDF / PowerPoint idxalı
        public async void ImportDocument()
        {
            var dlg = new OpenFileDialog
            {
                Title = "PDF və ya PowerPoint aç — hər səhifə ayrıca lövhə səhifəsi olur",
                Filter = "PDF və təqdimatlar (*.pdf;*.pptx;*.ppt;*.odp)|*.pdf;*.pptx;*.ppt;*.odp|PDF (*.pdf)|*.pdf|PowerPoint (*.pptx;*.ppt)|*.pptx;*.ppt",
                InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
            };
            if (dlg.ShowDialog(Toolbar) != true) return;
            string path = dlg.FileName;
            try
            {
                Overlay.Cursor = Cursors.Wait;
                string ext = Path.GetExtension(path).ToLowerInvariant();
                if (ext != ".pdf")
                {
                    Toast("Təqdimat PDF-ə çevrilir... (PowerPoint / LibreOffice)");
                    string pdf = await Importer.PresentationToPdfAsync(path);
                    if (pdf == null)
                    {
                        Overlay.Cursor = null;
                        Info("PowerPoint faylını açmaq üçün kompüterdə Microsoft PowerPoint və ya pulsuz LibreOffice quraşdırılmalıdır.\n\nAlternativ: PowerPoint-da Fayl → Saxla → PDF seçin və PDF faylını açın.", "PowerPoint");
                        return;
                    }
                    path = pdf;
                }
                var progress = new Progress<(int, int)>(v => Toast($"Səhifə {v.Item1} / {v.Item2} hazırlanır..."));
                var imgs = await Importer.RenderPdfAsync(path, progress);
                if (DesktopMode) SetDesktopMode(false);
                var vis = new Size(Overlay.ActualWidth, Overlay.ActualHeight);
                var pagesEls = new List<List<UIElement>>();
                foreach (var im in imgs)
                {
                    double k = Math.Min((vis.Width - 40) / im.Bitmap.Width, (vis.Height - 110) / im.Bitmap.Height);
                    double w = im.Bitmap.Width * k, h = im.Bitmap.Height * k;
                    var img = new Image { Source = im.Bitmap, Stretch = Stretch.Fill, Width = w, Height = h, Tag = im.Bytes };
                    RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
                    InkCanvas.SetLeft(img, (vis.Width - w) / 2);
                    InkCanvas.SetTop(img, Math.Max(70, (vis.Height - h) / 2));
                    pagesEls.Add(new List<UIElement> { img });
                }
                Board.InsertPages(pagesEls);
                SetTool(Tool.Pen);
                ShowPageStrip();
                Toast($"{imgs.Count} səhifə açıldı ✔ — üstündən yaza bilərsiniz");
            }
            catch (Exception ex) { ShowError(ex, "Fayl açılmadı"); }
            finally { Overlay.Cursor = null; }
        }

        // ---- QR kod
        public void InsertQr()
        {
            string text = InputDialog.Ask(Toolbar, "QR kod", "Link və ya mətn yazın — şagirdlər telefonun kamerası ilə oxuyacaq:", "https://");
            if (string.IsNullOrWhiteSpace(text) || text == "https://") return;
            try
            {
                using var gen = new QRCoder.QRCodeGenerator();
                using var data = gen.CreateQrCode(text, QRCoder.QRCodeGenerator.ECCLevel.M, true);
                byte[] png = new QRCoder.PngByteQRCode(data).GetGraphic(8);
                var bmp = new BitmapImage();
                bmp.BeginInit(); bmp.CacheOption = BitmapCacheOption.OnLoad; bmp.StreamSource = new MemoryStream(png); bmp.EndInit(); bmp.Freeze();
                if (DesktopMode) SetDesktopMode(false);
                var c = Board.ViewCenter();
                var img = new Image { Source = bmp, Stretch = Stretch.Fill, Width = 260, Height = 260, Tag = png };
                RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.NearestNeighbor);
                Board.AddElement(img, c.X - 130, c.Y - 130);
                Board.SetTool(Tool.Select);
                Board.Ink.Select(new UIElement[] { img });
                Toolbar.Refresh();
                Toast("QR kod hazırdır ✔");
            }
            catch (Exception ex) { ShowError(ex, "QR kod yaranmadı"); }
        }

        // ---- Proyektor (ikinci ekran)
        private ProjectorWindow _projector;
        public bool ProjectorOn => _projector != null;
        public void ToggleProjector()
        {
            if (_projector != null) { _projector.Close(); _projector = null; Toast("Proyektor rejimi bağlandı"); return; }
            var mine = Overlay.Monitor ?? MonitorOfDock();
            var other = Native.GetMonitors().FirstOrDefault(m => m.Handle != mine.Handle);
            if (other == null)
            {
                Info("İkinci ekran (proyektor / televizor) tapılmadı.\n\nProyektoru qoşun və Windows-da Win + P → \"Genişləndir\" (Extend) seçin, sonra yenidən cəhd edin.", "Proyektor rejimi");
                return;
            }
            if (!Overlay.IsVisible) ShowBoard();
            _projector = new ProjectorWindow(Board.Root, other);
            _projector.Closed += (s, e) => _projector = null;
            _projector.Show();
            Toast("Proyektor rejimi: ikinci ekranda yalnız lövhə görünür ✔");
        }

        // ---- Rəy bildir: poçt proqramı açılır, versiya və sistem məlumatı avtomatik yazılır
        public void SendFeedback()
        {
            if (!System.Text.RegularExpressions.Regex.IsMatch(AppInfo.FeedbackEmail, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            {
                Info("Rəy ünvanı hələ təyin edilməyib.", "Rəy bildir");
                return;
            }
            string body = string.Join("\r\n", new[]
            {
                "", "", "---",
                $"PenSync v{AppInfo.Version} (Windows)",
                $"Dil: {Lang.Current}",
                $"Sistem: {Environment.OSVersion.VersionString} ({(Environment.Is64BitOperatingSystem ? "64" : "32")}-bit)",
                $"Ekran: {SystemParameters.PrimaryScreenWidth}×{SystemParameters.PrimaryScreenHeight}, virtual: {SystemParameters.VirtualScreenWidth}×{SystemParameters.VirtualScreenHeight}",
            });
            string subject = $"PenSync v{AppInfo.Version} — {Lang.T("Rəy")}";
            string mail = $"mailto:{AppInfo.FeedbackEmail}?subject={Uri.EscapeDataString(subject)}&body={Uri.EscapeDataString(body)}";
            try
            {
                if (AppInfo.FeedbackForm.StartsWith("https://") && Confirm("Təklif formasını açmaq istəyirsiniz?\n(Xeyr — e-poçt ilə yazmaq)"))
                    Process.Start(new ProcessStartInfo(AppInfo.FeedbackForm) { UseShellExecute = true });
                else
                    Process.Start(new ProcessStartInfo(mail) { UseShellExecute = true });
            }
            catch (Exception ex) { ShowError(ex, $"Poçt proqramı açılmadı. Rəyinizi bu ünvana yazın: {AppInfo.FeedbackEmail}"); }
        }

        // ---- Yeniləmə yoxlaması (GitHub Releases)
        public async Task CheckUpdateAsync(bool manual)
        {
            if (!System.Text.RegularExpressions.Regex.IsMatch(AppInfo.UpdateRepo, @"^[\w.-]+/[\w.-]+$"))
            {
                if (manual) Info("Yeniləmə yoxlaması üçün GitHub reposu təyin edilməyib.\nProqram GitHub Actions ilə yığılanda bu avtomatik qurulur.", "Yeniləmə");
                return;
            }
            try
            {
                using var http = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(10) };
                http.DefaultRequestHeaders.UserAgent.ParseAdd("PenSync-update-check");
                var json = await http.GetStringAsync($"https://api.github.com/repos/{AppInfo.UpdateRepo}/releases/latest");
                using var doc = System.Text.Json.JsonDocument.Parse(json);
                string tag = doc.RootElement.GetProperty("tag_name").GetString();
                string url = doc.RootElement.GetProperty("html_url").GetString();
                Settings.LastUpdateCheck = DateTime.Now; Settings.Save();
                if (IsNewer(tag, AppInfo.Version))
                {
                    if (Confirm($"Yeni versiya var: {tag} (sizdə: v{AppInfo.Version}).\nYükləmə səhifəsi açılsın?"))
                        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                }
                else if (manual) Toast($"Sizdə ən son versiyadır (v{AppInfo.Version}) ✔");
            }
            catch (Exception ex) { if (manual) ShowError(ex, "Yeniləmə yoxlanmadı (internet?)"); else Log.Error("Update", ex); }
        }

        private static bool IsNewer(string a, string b)
        {
            int[] P(string v) => v.TrimStart('v', 'V').Split('.').Select(x => int.TryParse(new string(x.TakeWhile(char.IsDigit).ToArray()), out int n) ? n : 0).ToArray();
            var x = P(a); var y = P(b);
            for (int i = 0; i < Math.Max(x.Length, y.Length); i++)
            {
                int p = i < x.Length ? x[i] : 0, q = i < y.Length ? y[i] : 0;
                if (p != q) return p > q;
            }
            return false;
        }

        // ---- Dil
        public void SetLanguage(string lang)
        {
            if (lang == Settings.Language) return;
            Settings.Language = lang; Settings.Save();
            Lang.Load(lang);
            if (Confirm("Dil dəyişdi. Proqram indi yenidən açılsın?"))
            {
                try { Process.Start(new ProcessStartInfo(AppInfo.ExePath) { UseShellExecute = true }); } catch { }
                Exit();
            }
        }

        // ---- Funksiya qrafiki
        public void InsertGraph()
        {
            string expr = InputDialog.Ask(Toolbar, "Funksiya qrafiki", "y = f(x) ifadəsini yazın. Nümunələr:  x^2 - 3   •   2x + 1   •   sin(x)   •   sqrt(x)   •   1/x   •   abs(x)", "x^2 - 3");
            if (string.IsNullOrWhiteSpace(expr)) return;
            try { MathExpr.Compile(expr); }
            catch (Exception ex) { Info("İfadədə xəta: " + ex.Message, "Funksiya qrafiki"); return; }
            if (DesktopMode) SetDesktopMode(false);
            var sh = new ShapeElement();
            sh.SetState(new ShapeState { Kind = "Funksiya qrafiki", Width = 560, Height = 414, Depth = 70, Color = Board.Color.ToString(), Thickness = 3, Expr = expr, XRange = 10 });
            var gc = Board.ViewCenter();
            Board.AddElement(sh, gc.X - 280, gc.Y - 207);
            Board.SetTool(Tool.Select);
            Board.Ink.Select(new UIElement[] { sh });
            Toolbar.Refresh();
        }

        public void ChangeThickness(int delta)
        {
            Board.SetThickness(Board.Thickness + delta);
            Settings.Thickness = Board.Thickness;
            Toolbar.Refresh();
            Toolbar.UpdateSelectionPanels();
        }

        public void SetShowAngles(bool on)
        {
            Settings.ShowAngles = on;
            Settings.Save();
            ShapeElement.AnglesVisible = on;
            foreach (var p in Board.Pages)
                foreach (var el in Board.ElementsOf(p).OfType<ShapeElement>()) el.InvalidateVisual();
        }

        public void ToggleRuler()
        {
            if (!License.Allowed) { License.ShowPanel(Lang.T("Xətkeş")); return; }
            var r = Overlay.Ruler;
            if (r.Visibility == Visibility.Visible) r.Visibility = Visibility.Collapsed;
            else
            {
                r.Visibility = Visibility.Visible;
                double l = Canvas.GetLeft(r), t = Canvas.GetTop(r);
                if (l < 0 || t < 0 || l > Overlay.ActualWidth - 50 || t > Overlay.ActualHeight - 30)
                {
                    Canvas.SetLeft(r, (Overlay.ActualWidth - RulerControl.LengthDip) / 2);
                    Canvas.SetTop(r, Overlay.ActualHeight / 2);
                }
            }
            Toolbar.Refresh();
        }

        public void SetBackground(BgMode m)
        {
            if (DesktopMode) SetDesktopMode(false);
            // Lövhə növü seçiləndə əl ilə seçilmiş fon rəngi sıfırlanır — "Ağ lövhə" həmişə ağ olsun
            if (!string.IsNullOrEmpty(Settings.BgColor) || Board.BgColor.HasValue)
            {
                Settings.BgColor = "";
                Settings.Save();
                Board.BgColor = null;
                Board.RefreshBackground();
            }
            Board.SetBackground(m);
        }

        public void GoPage(int d)
        {
            if (d > 0 && Board.Index == Board.Pages.Count - 1) { AddPage(); return; }
            Board.SwitchTo(Board.Index + d);
            ShowPageStrip();
        }

        public void GoToPage(int i)
        {
            Board.SwitchTo(i);
            Toolbar.Refresh();
        }

        public void MovePage(int i, int delta)
        {
            Board.MovePage(i, delta);
            Toolbar.Refresh();
        }

        public void AddPage()
        {
            Board.AddPage();
            ShowPageStrip();
        }

        public void TogglePageStrip()
        {
            if (_strip.IsVisible) { _strip.Hide(); Settings.ShowPageStrip = false; Settings.Save(); }
            else ShowPageStrip();
        }

        private void ShowPageStrip()
        {
            if (!Overlay.IsVisible) return;
            if (!Settings.ShowPageStrip) { Settings.ShowPageStrip = true; Settings.Save(); }
            if (!_strip.IsVisible) { _strip.Show(); ApplyCaptureExclusion(); }
            _strip.ScheduleRefresh();
            _strip.Place();
        }

        public void DeletePage()
        {
            bool hasContent = Board.Ink.Strokes.Count > 0 || Board.Ink.Children.Count > 0;
            if (hasContent && !Confirm($"Səhifə {Board.Index + 1} silinsin? Bu əməliyyatı geri almaq olmur.")) return;
            Board.DeletePage();
        }

        public void InsertSymbol(string sym)
        {
            if (DesktopMode) SetDesktopMode(false);
            var vc = Board.ViewCenter();
            double cx = vc.X - 40 + (_symbolCount % 6) * 36;
            double cy = vc.Y - 40 + (_symbolCount / 6 % 5) * 36;
            _symbolCount++;
            var tb = Board.CreateText(new Point(cx, cy), sym, 32, null, false);
            Board.SetTool(Tool.Select);
            Board.Ink.Select(new UIElement[] { tb });
            Toolbar.Refresh();
        }

        public void DuplicateSelection()
        {
            var strokes = Board.Ink.GetSelectedStrokes();
            var els = Board.Ink.GetSelectedElements().ToList();
            if (strokes.Count == 0 && els.Count == 0) return;
            const double off = 24;
            var newStrokes = new StrokeCollection();
            var newEls = new List<UIElement>();
            Board.Cur.Undo.BeginGroup();
            foreach (var s in strokes)
            {
                var c = s.Clone();
                var m = Matrix.Identity; m.Translate(off, off);
                c.Transform(m, false);
                newStrokes.Add(c);
            }
            if (newStrokes.Count > 0) Board.Ink.Strokes.Add(newStrokes);
            foreach (var el in els)
            {
                double x = InkCanvas.GetLeft(el) + off, y = InkCanvas.GetTop(el) + off;
                UIElement copy = null;
                switch (el)
                {
                    case ShapeElement sh:
                        var ns = new ShapeElement();
                        ns.SetState(sh.GetState());
                        copy = ns;
                        Board.AddElement(ns, x, y);
                        break;
                    case TextBox tb when Board.IsNote(tb):
                        var n = Board.CreateNote(new Point(x, y), tb.Text);
                        n.Width = tb.Width; n.Height = tb.Height;
                        copy = n;
                        break;
                    case TextBox tb:
                        var t2 = Board.CreateText(new Point(x, y), tb.Text, tb.FontSize, (tb.Foreground as SolidColorBrush)?.Color, false);
                        copy = t2;
                        break;
                    case Image img:
                        var ni = new Image { Source = img.Source, Stretch = Stretch.Fill, Width = img.ActualWidth, Height = img.ActualHeight, Tag = img.Tag };
                        Board.AddElement(ni, x, y);
                        copy = ni;
                        break;
                }
                if (copy != null) newEls.Add(copy);
            }
            Board.Cur.Undo.EndGroup();
            Board.Ink.Select(newStrokes, newEls);
        }

        // ==================================================================
        // Şəkillər
        // ==================================================================
        public async void Snip()
        {
            if (!License.Allowed) { License.ShowPanel(Lang.T("Ekran kəsmə")); return; }
            try
            {
                if (DesktopMode) SetDesktopMode(false);
                var mon = Overlay.Monitor ?? MonitorOfDock();
                bool boardVisible = Overlay.IsVisible;
                Toolbar.Hide(); Overlay.Hide(); _dock.Hide();
                await Task.Delay(220);
                BitmapSource shot;
                try { shot = Native.CaptureScreen(mon.Bounds); }
                finally
                {
                    _dock.Show();
                    if (boardVisible) { Overlay.Show(); Toolbar.Show(); Native.PlacePixels(Overlay, mon.Work); }
                }
                var w = new SnipWindow(shot, mon) { Owner = Toolbar.IsVisible ? Toolbar : null };
                if (w.ShowDialog() != true || w.Result == null) return;
                if (w.Action == SnipWindow.SnipAction.Clipboard)
                {
                    Clipboard.SetImage(w.Result);
                    Toast("Kəsilmiş sahə buferə kopyalandı ✔");
                    return;
                }
                if (w.Action == SnipWindow.SnipAction.Save)
                {
                    var dlg = new SaveFileDialog { Filter = "PNG (*.png)|*.png|JPG (*.jpg)|*.jpg", FileName = $"Kesim_{DateTime.Now:yyyyMMdd_HHmmss}.png", InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures) };
                    if (dlg.ShowDialog(Toolbar) == true)
                    {
                        bool jpg = dlg.FileName.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase);
                        File.WriteAllBytes(dlg.FileName, jpg ? Export.EncodeJpeg(w.Result) : EncodePng(w.Result));
                        Toast("Şəkil saxlanıldı ✔");
                    }
                    return;
                }
                if (!Overlay.IsVisible) ShowBoard();
                var r = w.ResultRect;
                var p = Board.ScreenToWorld(Overlay.PointFromScreen(new Point(r.Left, r.Top)));
                var size = new Size(r.Width / mon.Scale / Board.Zoom, r.Height / mon.Scale / Board.Zoom);
                Board.AddImage(w.Result, EncodePng(w.Result), new Rect(p, size));
                Toolbar.Refresh();
                Overlay.Activate();
            }
            catch (Exception ex) { ShowError(ex); }
        }

        public void ImportImage()
        {
            var dlg = new OpenFileDialog { Filter = "Şəkillər (*.png;*.jpg;*.jpeg;*.bmp;*.gif)|*.png;*.jpg;*.jpeg;*.bmp;*.gif|Bütün fayllar|*.*", Title = "Şəkil əlavə et" };
            if (dlg.ShowDialog(Toolbar) != true) return;
            try
            {
                var bytes = File.ReadAllBytes(dlg.FileName);
                InsertImageBytes(bytes);
            }
            catch (Exception ex) { ShowError(ex, "Şəkil açılmadı"); }
        }

        private void InsertImageBytes(byte[] bytes)
        {
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.StreamSource = new MemoryStream(bytes);
            bmp.EndInit();
            bmp.Freeze();
            InsertBitmap(bmp, bytes);
        }

        private void InsertBitmap(BitmapSource bmp, byte[] encoded)
        {
            if (DesktopMode) SetDesktopMode(false);
            var vis = Board.VisibleWorldSize();
            double maxW = vis.Width * 0.6, maxH = vis.Height * 0.6;
            double w = bmp.Width, h = bmp.Height;
            double k = Math.Min(1, Math.Min(maxW / w, maxH / h));
            w *= k; h *= k;
            var ic = Board.ViewCenter();
            Board.AddImage(bmp, encoded, new Rect(ic.X - w / 2, ic.Y - h / 2, w, h));
            Toolbar.Refresh();
        }

        public static byte[] EncodePng(BitmapSource b)
        {
            var enc = new PngBitmapEncoder();
            enc.Frames.Add(BitmapFrame.Create(b));
            using var ms = new MemoryStream();
            enc.Save(ms);
            return ms.ToArray();
        }

        // ==================================================================
        // Saxla / aç
        // ==================================================================
        private async Task<BitmapSource> CaptureUnderBoardAsync()
        {
            var mon = Overlay.Monitor;
            Toolbar.Hide(); Overlay.Hide(); _dock.Hide();
            await Task.Delay(220);
            try { return Native.CaptureScreen(mon.Work); }
            finally { _dock.Show(); Overlay.Show(); Toolbar.Show(); Native.PlacePixels(Overlay, mon.Work); }
        }

        public async void SavePng()
        {
            try
            {
                var dlg = new SaveFileDialog
                {
                    Filter = "PNG şəkil (*.png)|*.png|JPG şəkil (*.jpg)|*.jpg",
                    FileName = $"Lovhe_{DateTime.Now:yyyyMMdd_HHmmss}.png",
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures)
                };
                if (dlg.ShowDialog(Toolbar) != true) return;
                double scale = Overlay.Monitor?.Scale ?? 1;
                BitmapSource img;
                if (Board.Cur.Bg == BgMode.Transparent)
                {
                    // Şəffaf rejimdə arxadakı ekran da şəklə düşsün
                    var under = await CaptureUnderBoardAsync();
                    img = Board.RenderPage(scale, null, under);
                }
                else img = Board.RenderPage(scale);
                bool jpg = dlg.FileName.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase) || dlg.FileName.EndsWith(".jpeg", StringComparison.OrdinalIgnoreCase);
                File.WriteAllBytes(dlg.FileName, jpg ? Export.EncodeJpeg(img) : EncodePng(img));
                Toast("Şəkil saxlanıldı ✔");
            }
            catch (Exception ex) { ShowError(ex, "Şəkil saxlanmadı"); }
        }

        public void SaveAllPng()
        {
            try
            {
                var dlg = new OpenFolderDialog { Title = "Səhifələrin saxlanacağı qovluğu seçin", InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures) };
                if (dlg.ShowDialog(Toolbar) != true) return;
                int cur = Board.Index;
                double scale = Overlay.Monitor?.Scale ?? 1;
                string stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
                for (int i = 0; i < Board.Pages.Count; i++)
                {
                    Board.SwitchTo(i);
                    Overlay.UpdateLayout();
                    var bg = Board.Cur.Bg == BgMode.Transparent ? Brushes.White : null;
                    var img = Board.RenderPage(scale, bg);
                    File.WriteAllBytes(Path.Combine(dlg.FolderName, $"Lovhe_{stamp}_sehife{i + 1:00}.png"), EncodePng(img));
                }
                Board.SwitchTo(cur);
                Toast($"{Board.Pages.Count} səhifə saxlanıldı ✔");
            }
            catch (Exception ex) { ShowError(ex, "Səhifələr saxlanmadı"); }
        }

        /// <summary>Bütün səhifələri ardıcıl çəkir (şəffaf səhifələr ağ fonla).</summary>
        private List<BitmapSource> RenderAllPages()
        {
            var list = new List<BitmapSource>();
            int cur = Board.Index;
            double scale = Math.Max(1, Overlay.Monitor?.Scale ?? 1);
            for (int i = 0; i < Board.Pages.Count; i++)
            {
                Board.SwitchTo(i);
                Overlay.UpdateLayout();
                list.Add(Board.RenderPage(scale, Board.Cur.Bg == BgMode.Transparent ? Brushes.White : null));
            }
            Board.SwitchTo(cur);
            return list;
        }

        public void SavePdf()
        {
            try
            {
                var dlg = new SaveFileDialog
                {
                    Filter = "PDF sənəd (*.pdf)|*.pdf",
                    FileName = $"Dars_{DateTime.Now:yyyyMMdd_HHmm}.pdf",
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
                };
                if (dlg.ShowDialog(Toolbar) != true) return;
                Overlay.Cursor = Cursors.Wait;
                var pages = RenderAllPages();
                Export.WritePdf(dlg.FileName, pages, Overlay.Monitor?.Scale ?? 1);
                Overlay.Cursor = null;
                Toast($"PDF saxlanıldı ✔ ({pages.Count} səhifə)");
            }
            catch (Exception ex) { Overlay.Cursor = null; ShowError(ex, "PDF saxlanmadı"); }
        }

        public async void CopyPageToClipboard()
        {
            try
            {
                double scale = Overlay.Monitor?.Scale ?? 1;
                BitmapSource img = Board.Cur.Bg == BgMode.Transparent
                    ? Board.RenderPage(scale, null, await CaptureUnderBoardAsync())
                    : Board.RenderPage(scale);
                var conv = new FormatConvertedBitmap(img, PixelFormats.Bgr32, null, 0);
                conv.Freeze();
                Clipboard.SetImage(conv);
                Toast("Səhifə buferə kopyalandı — Word / WhatsApp-da Ctrl+V ✔");
            }
            catch (Exception ex) { ShowError(ex, "Buferə kopyalanmadı"); }
        }

        public void SaveProject()
        {
            var dlg = new SaveFileDialog
            {
                Filter = "PenSync layihəsi (*.pensync)|*.pensync",
                FileName = $"Dars_{DateTime.Now:yyyyMMdd_HHmm}.pensync",
                InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
            };
            if (dlg.ShowDialog(Toolbar) != true) return;
            try { ProjectFile.Save(Board, dlg.FileName); Toast("Layihə saxlanıldı ✔"); }
            catch (Exception ex) { ShowError(ex, "Layihə saxlanmadı"); }
        }

        public void OpenProject()
        {
            var dlg = new OpenFileDialog { Filter = "PenSync layihəsi (*.pensync, *.json)|*.pensync;*.json", InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments) };
            if (dlg.ShowDialog(Toolbar) != true) return;
            OpenProjectFile(dlg.FileName);
        }

        public void OpenProjectFile(string path)
        {
            try
            {
                if (HasAnyContent() && !Confirm("Cari lövhə bağlanacaq. Davam edilsin?\n(Əvvəlcə saxlamaq üçün \"Xeyr\" seçin.)")) return;
                ProjectFile.Load(Board, path);
                Toolbar.Refresh();
                Toast($"Açıldı: {Path.GetFileName(path)}");
            }
            catch (Exception ex) { ShowError(ex, "Layihə açılmadı"); }
        }

        private static string LastBoardPath => Path.Combine(AppInfo.DataDir, "son_lovhe.pensync");

        public void RestoreLastBoard()
        {
            if (!File.Exists(LastBoardPath)) { Toast("Saxlanmış son lövhə yoxdur"); return; }
            OpenProjectFile(LastBoardPath);
        }

        private bool HasAnyContent() =>
            Board.Pages.Any(p => p.Strokes.Count > 0 || Board.ElementsOf(p).Count > 0);

        public void OpenRecordFolder()
        {
            try { Process.Start(new ProcessStartInfo("explorer.exe", $"\"{Settings.EffectiveRecordFolder}\"") { UseShellExecute = true }); }
            catch (Exception ex) { ShowError(ex); }
        }

        // ==================================================================
        // Video qeyd
        // ==================================================================
        public void ToggleRecording()
        {
            if (_rec == null && !License.Allowed) { License.ShowPanel(Lang.T("Video izah")); return; }
            if (_rec == null) StartRecording();
            else _ = StopRecordingAsync(true);
        }

        private void StartRecording()
        {
            try
            {
                var mon = Overlay.Monitor ?? MonitorOfDock();
                string path = Path.Combine(Settings.EffectiveRecordFolder, $"Izah_Qeydi_{DateTime.Now:yyyyMMdd_HHmmss}.mp4");
                _rec = new ScreenRecorder(path, mon.Bounds, Settings.RecordMicrophone, Settings.RecordCursor);
                _rec.Start();
            }
            catch (Exception ex)
            {
                _rec = null;
                ShowError(ex, "Video qeyd başlamadı");
                return;
            }
            _recTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(500) };
            bool blink = false;
            _recTimer.Tick += (s, e) =>
            {
                if (_rec == null) return;
                blink = !blink;
                var t = _rec.Elapsed;
                string mic = _rec.HasAudio ? "🎙 " : "";
                Toolbar.SetRecordingState(true, _rec.Paused, $"{mic}{(int)t.TotalMinutes:00}:{t.Seconds:00}");
                Toolbar.BlinkRecord(_rec.Paused || blink);
                if (_rec.Failed != null) { var f = _rec.Failed; _ = StopRecordingAsync(false); ShowError(f, "Video qeyd dayandı"); }
            };
            _recTimer.Start();
            Toolbar.SetRecordingState(true, false, _rec.HasAudio ? "🎙 00:00" : "00:00");
            _dock.SetRecording(true);
            Toast(_rec.HasAudio ? "Video qeyd başladı (mikrofon ilə) — dayandırmaq üçün F9" : "Video qeyd başladı (səssiz) — dayandırmaq üçün F9");
        }

        public void TogglePause()
        {
            if (_rec == null) return;
            _rec.SetPaused(!_rec.Paused);
            var t = _rec.Elapsed;
            Toolbar.SetRecordingState(true, _rec.Paused, $"{(int)t.TotalMinutes:00}:{t.Seconds:00}");
        }

        private async Task StopRecordingAsync(bool ask)
        {
            var rec = _rec;
            if (rec == null) return;
            _rec = null;
            _recTimer?.Stop();
            Toolbar.SetRecordingState(false, false, null);
            Toolbar.BlinkRecord(true);
            _dock.SetRecording(false);
            string path = null;
            try { path = await Task.Run(() => rec.Stop()); }
            catch (Exception ex) { Log.Error("StopRecording", ex); }
            if (!ask || path == null || !File.Exists(path)) return;

            double mb = Math.Round(new FileInfo(path).Length / 1048576.0, 1);
            try
            {
                var list = new System.Collections.Specialized.StringCollection { path };
                Clipboard.SetFileDropList(list);
            }
            catch { }
            var res = MessageBox.Show(Toolbar.IsVisible ? Toolbar : (Window)_dock,
                Lang.T($"İzah videosu saxlanıldı ({mb} MB) və göndərmək üçün buferə kopyalandı.") + "\n" + Lang.T("WhatsApp / Telegram-da Ctrl+V ilə göndərə bilərsiniz.") + "\n\n" + path + "\n\n" + Lang.T("• BƏLİ — videonu indi izlə") + "\n" + Lang.T("• XEYR — qovluğu aç") + "\n" + Lang.T("• LƏĞV ET — lövhəyə qayıt"),
                Lang.T("İzah videosu hazırdır"), MessageBoxButton.YesNoCancel, MessageBoxImage.Information);
            try
            {
                if (res == MessageBoxResult.Yes) Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
                else if (res == MessageBoxResult.No) Process.Start("explorer.exe", $"/select,\"{path}\"");
            }
            catch (Exception ex) { ShowError(ex); }
        }

        // ==================================================================
        // Əl yazısı → çap mətni
        // ==================================================================
        public void StartOcr()
        {
            if (DesktopMode) SetDesktopMode(false);
            var sel = Board.Tool == Tool.Select ? Board.Ink.GetSelectedStrokes() : new StrokeCollection();
            if (sel.Count > 0) { _ = ConvertStrokesAsync(sel.Where(s => !s.DrawingAttributes.IsHighlighter).ToList()); return; }
            if (!Board.Ink.Strokes.Any(s => !s.DrawingAttributes.IsHighlighter))
            {
                Info("Lövhədə əl yazısı tapılmadı. Əvvəlcə qələmlə rəqəm və ya hərf yazın, sonra bu düyməyə basın.", "Əl yazısı → çap mətni");
                return;
            }
            SetTool(Tool.Ocr);
            Toast("Yazının üstündən çərçivə çəkin — ya da sadəcə klikləyin (hamısı çevrilir)");
        }

        private async Task RunOcrAsync(Rect? region)
        {
            var strokes = Board.Ink.Strokes.Where(s => !s.DrawingAttributes.IsHighlighter &&
                (region == null || s.StylusPoints.Any(p => region.Value.Contains(p.ToPoint())))).ToList();
            if (strokes.Count == 0) { SetTool(Tool.Pen); Toast("Seçilmiş sahədə yazı tapılmadı"); return; }
            await ConvertStrokesAsync(strokes);
        }

        private async Task ConvertStrokesAsync(List<Stroke> strokes)
        {
            Overlay.Cursor = Cursors.Wait;
            Toolbar.Cursor = Cursors.Wait;
            HandwritingResult res;
            try { res = await Handwriting.ConvertAsync(Board, strokes, Settings.OnlineHandwriting); }
            finally { Overlay.Cursor = null; Toolbar.Cursor = null; }

            if (res.Created.Count == 0)
            {
                SetTool(Tool.Pen);
                string why = res.Diagnostics.Count > 0 ? "\n\nSəbəb:\n• " + string.Join("\n• ", res.Diagnostics.Distinct()) : "";
                Info("Əl yazısı tanınmadı. Yazını bir az böyük və aydın yazıb təkrar cəhd edin. Əl yazınız silinmədi." + why +
                     "\n\nİpucu: internetə qoşulun (⚙ → \"Əl yazısını internetlə tanı\" aktiv olsun), ya da Windows Parametrləri → Vaxt və dil → Dil → dil → Seçimlər → \"Əl yazısı\" paketini quraşdırın.",
                     "Əl yazısı → çap mətni");
                return;
            }
            Board.SetTool(Tool.Select);
            Board.Ink.Select(res.Created.Cast<UIElement>());
            Toolbar.Refresh();
            Toolbar.UpdateSelectionPanels();
            Toast($"{res.Created.Count} sətir çap mətninə çevrildi ✔ ({res.Engine})");
        }

        // ==================================================================
        // Klaviatura
        // ==================================================================
        public void HandleKey(KeyEventArgs e)
        {
            try { HandleKeyCore(e); }
            catch (Exception ex) { Log.Error("HandleKey", ex); }
        }

        private void HandleKeyCore(KeyEventArgs e)
        {
            var key = e.Key == Key.System ? e.SystemKey : e.Key;
            var mods = Keyboard.Modifiers;
            bool ctrl = mods.HasFlag(ModifierKeys.Control), shift = mods.HasFlag(ModifierKeys.Shift);
            bool typing = Keyboard.FocusedElement is TextBox;

            switch (key)
            {
                case Key.F1: ShowHelp(); e.Handled = true; return;
                case Key.F9: ToggleRecording(); e.Handled = true; return;
                case Key.F10: SetDesktopMode(!DesktopMode); e.Handled = true; return;
            }
            if (typing)
            {
                if (key == Key.Escape) { Keyboard.ClearFocus(); Overlay.Focus(); SetTool(Tool.Select); e.Handled = true; }
                return; // mətn yazılarkən digər qısa yollar işləməsin
            }
            if (key == Key.Escape && _cover != null) { _cover.Close(); _cover = null; UpdateToggles(); e.Handled = true; return; }
            if (key == Key.Escape && _magnifier != null) { ToggleMagnifier(); e.Handled = true; return; }
            if (_magnifier != null && !ctrl && (key == Key.OemPlus || key == Key.Add)) { _magnifier.Zoom = Math.Min(8, _magnifier.Zoom + 0.5); e.Handled = true; return; }
            if (_magnifier != null && !ctrl && (key == Key.OemMinus || key == Key.Subtract)) { _magnifier.Zoom = Math.Max(1.5, _magnifier.Zoom - 0.5); e.Handled = true; return; }
            if (ctrl)
            {
                switch (key)
                {
                    case Key.Z when shift: Board.Redo(); break;
                    case Key.Z: Board.Undo(); break;
                    case Key.Y: Board.Redo(); break;
                    case Key.S when shift: SaveProject(); break;
                    case Key.P: SavePdf(); break;
                    case Key.C when shift: CopyPageToClipboard(); break;
                    case Key.S: SavePng(); break;
                    case Key.O: OpenProject(); break;
                    case Key.D: DuplicateSelection(); break;
                    case Key.D0: case Key.NumPad0: ResetZoom(); break;
                    case Key.OemPlus: case Key.Add: ZoomBy(1.2); break;
                    case Key.OemMinus: case Key.Subtract: ZoomBy(1 / 1.2); break;
                    case Key.A: SetTool(Tool.Select); Board.Ink.Select(Board.Ink.Strokes, Board.Ink.Children.Cast<UIElement>()); break;
                    case Key.C: Board.Ink.CopySelection(); break;
                    case Key.X: Board.CutSelection(); break;
                    case Key.V: if (!Board.PasteInk()) PasteFromClipboard(); break;
                    default: return;
                }
                Toolbar.Refresh();
                e.Handled = true;
                return;
            }
            switch (key)
            {
                case Key.Delete:
                case Key.Back: Board.DeleteSelection(); break;
                case Key.Escape:
                case Key.Enter:
                    if (Board.Tool == Tool.Shape || Board.Tool == Tool.Ocr) SetTool(Tool.Pen);
                    else Board.Ink.Select(new StrokeCollection());
                    break;
                case Key.PageDown: GoPage(+1); break;
                case Key.PageUp: GoPage(-1); break;
                case Key.P: SetTool(Tool.Pen); break;
                case Key.M: SetTool(Tool.Marker); break;
                case Key.E: SetTool(Tool.Eraser); break;
                case Key.T: if (License.Allowed) SetTool(Tool.Text); else License.ShowPanel(Lang.T("Mətn və qeydlər")); break;
                case Key.S: SetTool(Tool.Select); break;
                case Key.R: ToggleRuler(); break;
                case Key.OemOpenBrackets: ChangeThickness(-1); break;
                case Key.OemCloseBrackets: ChangeThickness(+1); break;
                default: return;
            }
            Toolbar.Refresh();
            e.Handled = true;
        }

        private void PasteFromClipboard()
        {
            try
            {
                if (Clipboard.ContainsImage())
                {
                    var img = Clipboard.GetImage();
                    if (img == null) return;
                    // Bufer şəkli bəzən alfa kanalı səhv gəlir — Bgr32-yə çeviririk
                    var conv = new FormatConvertedBitmap(img, PixelFormats.Bgr32, null, 0);
                    conv.Freeze();
                    InsertBitmap(conv, EncodePng(conv));
                }
                else if (Clipboard.ContainsFileDropList())
                {
                    foreach (string f in Clipboard.GetFileDropList())
                    {
                        var ext = Path.GetExtension(f).ToLowerInvariant();
                        if (ext is ".png" or ".jpg" or ".jpeg" or ".bmp" or ".gif") InsertImageBytes(File.ReadAllBytes(f));
                    }
                }
                else if (Clipboard.ContainsText())
                {
                    var tc = Board.ViewCenter();
                    var tb = Board.CreateText(new Point(tc.X - 100, tc.Y - 40), Clipboard.GetText(), 24, null, false);
                    Board.SetTool(Tool.Select);
                    Board.Ink.Select(new UIElement[] { tb });
                }
            }
            catch (Exception ex) { ShowError(ex, "Buferdən əlavə edilmədi"); }
        }

        // ==================================================================
        // Dialoqlar
        // ==================================================================
        private Window DialogOwner => Toolbar != null && Toolbar.IsVisible ? Toolbar : null;

        public void ShowHelp()
        {
            string t =
$@"PENSYNC v{AppInfo.Version} — İSTİFADƏ BƏLƏDÇİSİ

SİMCƏ: ekranın kənarındakı yuvarlaq düyməyə klik — lövhə açılır/bağlanır.
   Sürüşdürmək olar. Sağ klik — menyu. Qısa yol: Ctrl + Alt + P (hər yerdən).

İŞLƏMƏ REJİMİ (🖱️, F10): yazılar ekranda qalır, amma siçan arxadakı
   proqramlara (PDF, brauzer, PowerPoint) klikləyir.

ALƏTLƏR:
   ✋ Seç — çərçivə çəkin və ya obyektə klikləyin; sürüşdürün, küncündən böyüdün.
   ✏️ Qələm — yenidən basın: 9 fırça (karandaş, fırça, kalliqrafiya, neon, sprey,
      qırıq / nöqtəli xətt, lazer), rəng seçici, şəffaflıq, 💧 damcı
   Qələmi bir an saxlayın → xətt düzəlir (15°-yə yapışır). ⚙ → ""Fiqur tanıma"".
   🖍️ Marker   🧹 Pozan (yenidən basın: bütöv xətt)
   🔤 Mətn   📝 Qeyd   🔷 2D/3D fiqurlar (bucaqlar avtomatik)
   📏 Xətkeş — kənarından çəkilən xətt düz olur; təkərlə fırladın.
   ∑ Fənn simvolları   ✂️ Ekrandan kəs   🖼️ Şəkil əlavə et
   ✍️ Əl yazısı → çap mətni   ◀ 1/1 ▶ Səhifələr   ▦ Lövhə fonu
   ⏺ Səsli video izah (MP4) — bitəndə fayl buferə kopyalanır.
   🔦 Spotlight / pərdə    ⏱️ Taymer    📈 Funksiya qrafiki (🔷 menyusunda)
   Fonlar: millimetrik, izometrik, nota, xəttatlıq dəftəri.

QISA YOLLAR:
   Ctrl+Z / Ctrl+Y — geri / irəli al     Delete — seçiləni sil
   Ctrl+D — kopyala    Ctrl+A — hamısını seç    Ctrl+V — şəkil/mətn yapışdır
   Ctrl+S — PNG saxla   Ctrl+Shift+S — layihəni saxla   Ctrl+O — layihəni aç
   P qələm · M marker · E pozan · T mətn · S seç · R xətkeş · [ ] qalınlıq
   PageUp / PageDown — səhifələr    F9 — video    F10 — işləmə rejimi    F1 — kömək

Xəta jurnalı: %LOCALAPPDATA%\PenSync\xeta.log";
            string ht = Lang.T("__HELP__");
            if (ht != "__HELP__") t = ht.Replace("{v}", AppInfo.Version);
            MessageBox.Show(DialogOwner ?? (Window)_dock, t, Lang.T("PenSync — Kömək"), MessageBoxButton.OK, MessageBoxImage.Information);
        }

        public bool Confirm(string text) =>
            MessageBox.Show(DialogOwner ?? (Window)_dock, Lang.T(text), "PenSync", MessageBoxButton.YesNo, MessageBoxImage.Question) == MessageBoxResult.Yes;

        public void Info(string text, string title) =>
            MessageBox.Show(DialogOwner ?? (Window)_dock, Lang.T(text), Lang.T(title), MessageBoxButton.OK, MessageBoxImage.Information);

        public void ShowError(Exception ex, string what = "Xəta baş verdi")
        {
            Log.Error(what, ex);
            try { MessageBox.Show(DialogOwner ?? (Window)_dock, $"{Lang.T(what)}:\n\n{ex.Message}\n\n{Lang.T("Proqram işləməyə davam edir.")}", "PenSync", MessageBoxButton.OK, MessageBoxImage.Warning); }
            catch { }
        }

        private Window _toast;
        private DispatcherTimer _toastTimer;

        /// <summary>Qısa, özü bağlanan bildiriş.</summary>
        public void Toast(string text)
        {
            try
            {
                var mon = Overlay.Monitor ?? DefaultMonitor();
                if (_toast == null)
                {
                    _toast = new Window
                    {
                        WindowStyle = WindowStyle.None, AllowsTransparency = true, Background = Brushes.Transparent,
                        ShowInTaskbar = false, Topmost = true, ShowActivated = false, SizeToContent = SizeToContent.WidthAndHeight,
                        ResizeMode = ResizeMode.NoResize, IsHitTestVisible = false, WindowStartupLocation = WindowStartupLocation.Manual
                    };
                    _toast.SourceInitialized += (s, e) => { Native.MakeToolWindow(_toast, true); Native.SetClickThrough(_toast, true); };
                    _toastTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(2.6) };
                    _toastTimer.Tick += (s, e) => { _toastTimer.Stop(); _toast.Hide(); };
                }
                _toast.Content = new Border
                {
                    Background = Res.Hex("#EE1E1E1E"), CornerRadius = new CornerRadius(10), Padding = new Thickness(16, 10, 16, 10),
                    BorderBrush = Res.Hex("#007ACC"), BorderThickness = new Thickness(1),
                    Child = new TextBlock { Text = Lang.T(text), Foreground = Brushes.White, FontSize = 15, FontFamily = new FontFamily("Segoe UI") }
                };
                _toast.Show();
                _toast.UpdateLayout();
                int w = (int)(_toast.ActualWidth * mon.Scale), h = (int)(_toast.ActualHeight * mon.Scale);
                Native.MoveWindowPx(_toast, mon.Work.Left + (mon.Work.Width - w) / 2, mon.Work.Bottom - h - (int)(40 * mon.Scale));
                Native.BringTopmost(_toast);
                _toastTimer.Stop();
                _toastTimer.Start();
            }
            catch (Exception ex) { Log.Error("Toast", ex); }
        }

        // ==================================================================
        public void Exit()
        {
            if (_exiting) return;
            _exiting = true;
            try
            {
                if (_rec != null) { var r = _rec; _rec = null; _recTimer?.Stop(); try { r.Stop(); } catch (Exception ex) { Log.Error("Exit.Stop", ex); } }
                if (Settings.AutoSaveBoard && HasAnyContent())
                {
                    try { ProjectFile.Save(Board, LastBoardPath); } catch (Exception ex) { Log.Error("AutoSave", ex); }
                }
                SaveToolbarPosition();
                Settings.Save();
            }
            catch (Exception ex) { Log.Error("Exit", ex); }
            try { _host.AllowClose = true; _host.Close(); } catch { }
            try { _toast?.Close(); } catch { }
            try { _strip.Close(); } catch { }
            try { _cover?.Close(); _timer?.Close(); _projector?.Close(); _magnifier?.Close(); } catch { }
            try { Toolbar.Close(); } catch { }
            try { _dock.Close(); } catch { }
            try { Overlay.Close(); } catch { }
            Application.Current.Shutdown();
        }
    }
}
