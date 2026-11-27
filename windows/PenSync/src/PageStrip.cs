using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;

namespace PenSync
{
    /// <summary>
    /// Ekranın ən aşağısında səhifə zolağı: kiçik şəkillər, kliklə keçid, yeni / sil / köçür.
    /// Kiçik şəkillər yaddaşda saxlanılır və yalnız dəyişən səhifə yenidən çəkilir — səhifə sayı sürətə təsir etmir.
    /// </summary>
    public sealed class PageStripWindow : Window
    {
        private readonly AppController C;
        private readonly StackPanel _tiles;
        private readonly ScrollViewer _scroll;
        private readonly DispatcherTimer _refresh;
        private bool _fullRebuild = true;
        private int _lastCount = -1, _lastIndex = -1;

        public PageStripWindow(AppController c)
        {
            C = c;
            Title = "PenSync — Səhifələr";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            ShowActivated = false;
            Topmost = true;
            SizeToContent = SizeToContent.WidthAndHeight;
            WindowStartupLocation = WindowStartupLocation.Manual;
            FontFamily = new FontFamily("Segoe UI");
            UseLayoutRounding = true;

            _tiles = new StackPanel { Orientation = Orientation.Horizontal };
            _scroll = new ScrollViewer
            {
                Content = _tiles,
                HorizontalScrollBarVisibility = ScrollBarVisibility.Auto,
                VerticalScrollBarVisibility = ScrollBarVisibility.Disabled,
                PanningMode = PanningMode.HorizontalOnly,
                Focusable = false
            };
            _scroll.PreviewMouseWheel += (s, e) => { _scroll.ScrollToHorizontalOffset(_scroll.HorizontalOffset - e.Delta); e.Handled = true; };

            var side = new StackPanel { Orientation = Orientation.Vertical, Margin = new Thickness(8, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
            side.Children.Add(SideBtn("➕ Yeni", "Yeni boş səhifə (cari səhifədən sonra)", () => C.AddPage(), "#28A745"));
            side.Children.Add(SideBtn("🗑 Sil", "Cari səhifəni sil", () => C.DeletePage(), "#7F1D1D"));
            side.Children.Add(SideBtn("✕ Bağla", "Səhifə zolağını gizlət", () => C.TogglePageStrip(), null));

            var dock = new DockPanel { LastChildFill = true };
            DockPanel.SetDock(side, Dock.Right);
            dock.Children.Add(side);
            dock.Children.Add(_scroll);

            Content = new Border
            {
                Background = Res.Hex("#F21E1E1E"),
                BorderBrush = Res.Hex("#555555"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(12),
                Padding = new Thickness(8),
                Margin = new Thickness(6),
                Child = dock,
                Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 12, ShadowDepth = 2, Opacity = 0.45 }
            };

            _refresh = new DispatcherTimer(DispatcherPriority.Background) { Interval = TimeSpan.FromMilliseconds(700) };
            _refresh.Tick += (s, e) => { _refresh.Stop(); Rebuild(); };

            SourceInitialized += (s, e) => Native.MakeToolWindow(this, true);
            SizeChanged += (s, e) => Place();
            IsVisibleChanged += (s, e) => { if (IsVisible) { _fullRebuild = true; Rebuild(); } };
        }

        private Button SideBtn(string text, string tip, Action click, string bg)
        {
            var b = new Button
            {
                Content = new TextBlock { Text = Lang.T(text), Foreground = Brushes.White, FontSize = 12, FontFamily = new FontFamily("Segoe UI Emoji, Segoe UI") },
                ToolTip = Lang.T(tip),
                Margin = new Thickness(0, 2, 0, 2),
                Padding = new Thickness(8, 4, 8, 4),
                MinWidth = 86,
                Cursor = Cursors.Hand,
                Focusable = false,
                Background = Res.Hex(bg ?? "#2D2D30"),
                BorderBrush = Res.Hex("#45454A"),
                HorizontalContentAlignment = HorizontalAlignment.Left
            };
            System.Windows.Automation.AutomationProperties.SetName(b, tip);
            b.Click += (s, e) => { try { click(); } catch (Exception ex) { C.ShowError(ex); } };
            return b;
        }

        /// <summary>Lövhədə dəyişiklik oldu: kiçik şəkli bir az sonra (fon rejimində) yenilə.</summary>
        public void ScheduleRefresh()
        {
            if (!IsVisible) return;
            var b = C.Board;
            if (b.Pages.Count != _lastCount || b.Index != _lastIndex) { _fullRebuild = true; _refresh.Stop(); Rebuild(); return; }
            _refresh.Stop();
            _refresh.Start();
        }

        public void Place()
        {
            var m = C.Overlay?.Monitor;
            if (m == null || !IsVisible) return;
            double k = m.Scale;
            double maxW = m.Work.Width / k - 40;
            _scroll.MaxWidth = Math.Max(300, maxW - 130);
            int w = (int)(ActualWidth * k), h = (int)(ActualHeight * k);
            Native.MoveWindowPx(this, m.Work.Left + Math.Max(0, (m.Work.Width - w) / 2), m.Work.Bottom - h - (int)(2 * k));
        }

        private void Rebuild()
        {
            if (!IsVisible) return;
            var b = C.Board;
            try
            {
                if (_fullRebuild || _tiles.Children.Count != b.Pages.Count)
                {
                    _tiles.Children.Clear();
                    for (int i = 0; i < b.Pages.Count; i++) _tiles.Children.Add(MakeTile(i));
                    _fullRebuild = false;
                }
                else if (b.Index < _tiles.Children.Count)
                {
                    // Yalnız cari səhifənin şəkli dəyişib
                    _tiles.Children[b.Index] = MakeTile(b.Index);
                }
                _lastCount = b.Pages.Count;
                _lastIndex = b.Index;
                if (b.Index < _tiles.Children.Count) ((FrameworkElement)_tiles.Children[b.Index]).BringIntoView();
            }
            catch (Exception ex) { Log.Error("PageStrip", ex); }
        }

        private FrameworkElement MakeTile(int i)
        {
            var b = C.Board;
            var p = b.Pages[i];
            bool cur = i == b.Index;
            var img = new Image { Source = b.ThumbFor(p), Width = Board.ThumbWidth, Stretch = Stretch.Uniform };
            RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
            var num = new Border
            {
                Background = Res.Hex(cur ? "#007ACC" : "#CC1E1E1E"),
                CornerRadius = new CornerRadius(0, 0, 6, 0),
                Padding = new Thickness(6, 1, 6, 1),
                HorizontalAlignment = HorizontalAlignment.Left,
                VerticalAlignment = VerticalAlignment.Top,
                Child = new TextBlock { Text = (i + 1).ToString(), Foreground = Brushes.White, FontWeight = FontWeights.Bold, FontSize = 12 }
            };
            var grid = new Grid();
            grid.Children.Add(img);
            grid.Children.Add(num);
            var tile = new Border
            {
                Child = grid,
                BorderBrush = Res.Hex(cur ? "#38BDF8" : "#555555"),
                BorderThickness = new Thickness(cur ? 3 : 1),
                CornerRadius = new CornerRadius(6),
                Margin = new Thickness(4, 0, 4, 0),
                Cursor = Cursors.Hand,
                ToolTip = Lang.T($"Səhifə {i + 1} — klik: keç; sağ klik: köçür / sil"),
                ClipToBounds = true
            };
            System.Windows.Automation.AutomationProperties.SetName(tile, $"Səhifə {i + 1}");
            int index = i;
            tile.MouseLeftButtonUp += (s, e) => C.GoToPage(index);
            var cm = new ContextMenu();
            void Add(string h, Action a, bool enabled = true) { var mi = new MenuItem { Header = Lang.T(h), IsEnabled = enabled }; mi.Click += (s, e) => a(); cm.Items.Add(mi); }
            Add("◀  Sola köçür", () => C.MovePage(index, -1), index > 0);
            Add("▶  Sağa köçür", () => C.MovePage(index, +1), index < b.Pages.Count - 1);
            Add("🗑  Bu səhifəni sil", () => { C.GoToPage(index); C.DeletePage(); });
            tile.ContextMenu = cm;
            return tile;
        }
    }
}
