using System;
using System.Globalization;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

namespace PenSync
{
    internal static class Res
    {
        public static BitmapSource Icon256 => Load("PenSync.Icon256.png");
        public static BitmapSource IconIco => Load("PenSync.Icon.ico");

        private static BitmapSource Load(string name)
        {
            try
            {
                using var s = typeof(Res).Assembly.GetManifestResourceStream(name);
                if (s == null) return null;
                var ms = new MemoryStream();
                s.CopyTo(ms);
                ms.Position = 0;
                var dec = BitmapDecoder.Create(ms, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
                var f = dec.Frames[0];
                // .ico-da ən böyük ölçünü seç
                foreach (var fr in dec.Frames) if (fr.PixelWidth > f.PixelWidth) f = fr;
                f.Freeze();
                return f;
            }
            catch { return null; }
        }

        public static Brush Hex(string hex)
        {
            var b = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
            b.Freeze();
            return b;
        }
    }

    // ======================================================================
    // Ekranı örtən şəffaf lövhə pəncərəsi
    // ======================================================================
    public sealed class OverlayWindow : Window
    {
        public readonly Board Board;
        public readonly Canvas TopLayer;
        public readonly RulerControl Ruler;
        public Native.Monitor Monitor { get; private set; }

        public OverlayWindow(Board board)
        {
            Board = board;
            Title = "PenSync — Lövhə";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            Topmost = true;
            WindowStartupLocation = WindowStartupLocation.Manual;
            Left = 0; Top = 0; Width = 800; Height = 600;

            var grid = new Grid();
            grid.Children.Add(board.Root);
            TopLayer = new Canvas { ClipToBounds = true };
            grid.Children.Add(TopLayer);
            Content = grid;

            Ruler = new RulerControl { Visibility = Visibility.Collapsed };
            Canvas.SetLeft(Ruler, 300);
            Canvas.SetTop(Ruler, 300);
            TopLayer.Children.Add(Ruler);

            SourceInitialized += (s, e) => { if (Monitor != null) Native.PlacePixels(this, Monitor.Work); };
            DpiChanged += (s, e) =>
            {
                // Başqa miqyaslı monitora keçəndə ölçünü yenidən dəqiq qur
                if (Monitor != null) Dispatcher.BeginInvoke(new Action(() => Native.PlacePixels(this, Monitor.Work)));
            };
        }

        /// <summary>Lövhəni verilmiş monitorun iş sahəsinə (taskbar xaric) yerləşdirir.</summary>
        public void PlaceOn(Native.Monitor m)
        {
            Monitor = m;
            // WPF ölçüləri təxmini (DIP), sonra piksel dəqiqliyi ilə düzəldirik
            Left = m.Work.Left / m.Scale; Top = m.Work.Top / m.Scale;
            Width = m.Work.Width / m.Scale; Height = m.Work.Height / m.Scale;
            Native.PlacePixels(this, m.Work);
        }

        /// <summary>Lövhədəki nöqtəni (DIP) ekran pikselinə çevirir.</summary>
        public Point ToScreenPx(Point p) => PointToScreen(p);

        /// <summary>Xətkeş görünürsə və xətt onun kənarından başlayırsa, xətti düz kənara yapışdırır.</summary>
        public void SnapStrokeToRuler(Stroke s)
        {
            if (Ruler.Visibility != Visibility.Visible) return;
            if (s.StylusPoints.Count < 2) return;
            var tr = Ruler.TransformToVisual(Board.Ink);
            double L = Ruler.ActualWidth, H = Ruler.ActualHeight;
            var edges = new[]
            {
                (tr.Transform(new Point(0, 0)), tr.Transform(new Point(L, 0))),
                (tr.Transform(new Point(0, H)), tr.Transform(new Point(L, H)))
            };
            var p0 = s.StylusPoints[0].ToPoint();
            foreach (var (A, B) in edges)
            {
                Vector u = B - A;
                double len = u.Length;
                if (len < 1) continue;
                u /= len;
                var n = new Vector(-u.Y, u.X);
                double dist = Math.Abs(Vector.Multiply(p0 - A, n));
                double t0 = Vector.Multiply(p0 - A, u);
                if (dist > 30 || t0 < -15 || t0 > len + 15) continue;

                double tmin = double.MaxValue, tmax = double.MinValue;
                foreach (var sp in s.StylusPoints)
                {
                    double t = Vector.Multiply(sp.ToPoint() - A, u);
                    tmin = Math.Min(tmin, t); tmax = Math.Max(tmax, t);
                }
                if (tmax - tmin < 4) return;
                // Qələmin qalınlığı qədər kənardan kənarlaşdır ki, xətkeşin altına düşməsin
                double side = Vector.Multiply(p0 - A, n) >= 0 ? 1 : -1;
                var off = n * side * (s.DrawingAttributes.Width / 2 + 1);
                var a = A + u * tmin + off;
                var b = A + u * tmax + off;
                var pts = new StylusPointCollection { new StylusPoint(a.X, a.Y, 0.5f), new StylusPoint(b.X, b.Y, 0.5f) };
                var da = s.DrawingAttributes.Clone();
                da.FitToCurve = false;
                s.DrawingAttributes = da;
                s.StylusPoints = pts;
                return;
            }
        }
    }

    // ======================================================================
    // İnteraktiv xətkeş (sm bölgüləri, fırlatma, sürüşdürmə)
    // ======================================================================
    public sealed class RulerControl : Grid
    {
        private readonly RotateTransform _rot = new RotateTransform(0);
        private readonly TextBlock _angle;
        private bool _drag;
        private Point _grab;
        public const double LengthDip = 640;

        public RulerControl()
        {
            Width = LengthDip; Height = 78;
            RenderTransformOrigin = new Point(0.5, 0.5);
            RenderTransform = _rot;
            Cursor = Cursors.SizeAll;
            ToolTip = "Xətkeş: sürüşdürün, təkərlə fırladın. Kənarından çəkilən xətt düz olur.";
            Children.Add(new RulerFace());

            var bar = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(0, 0, 0, 5) };
            bar.Children.Add(Small("−15°", () => SetAngle(_rot.Angle - 15)));
            bar.Children.Add(Small("−1°", () => SetAngle(_rot.Angle - 1)));
            bar.Children.Add(Small("0°", () => SetAngle(0)));
            bar.Children.Add(Small("+1°", () => SetAngle(_rot.Angle + 1)));
            bar.Children.Add(Small("+15°", () => SetAngle(_rot.Angle + 15)));
            _angle = new TextBlock { Text = "0°", FontWeight = FontWeights.Bold, Foreground = Res.Hex("#1E6FD9"), Margin = new Thickness(8, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center, MinWidth = 36 };
            bar.Children.Add(_angle);
            Children.Add(bar);

            MouseLeftButtonDown += (s, e) =>
            {
                if (e.OriginalSource is Button || FindButton(e.OriginalSource as DependencyObject)) return;
                _drag = true;
                _grab = e.GetPosition(Parent as UIElement);
                CaptureMouse();
                e.Handled = true;
            };
            MouseMove += (s, e) =>
            {
                if (!_drag) return;
                var p = e.GetPosition(Parent as UIElement);
                Canvas.SetLeft(this, Canvas.GetLeft(this) + (p.X - _grab.X));
                Canvas.SetTop(this, Canvas.GetTop(this) + (p.Y - _grab.Y));
                _grab = p;
            };
            MouseLeftButtonUp += (s, e) => { _drag = false; ReleaseMouseCapture(); };
            MouseWheel += (s, e) =>
            {
                double step = Keyboard.Modifiers.HasFlag(ModifierKeys.Shift) ? 15 : 1;
                SetAngle(_rot.Angle + (e.Delta > 0 ? step : -step));
                e.Handled = true;
            };
        }

        private static bool FindButton(DependencyObject d)
        {
            while (d != null) { if (d is Button) return true; d = VisualTreeHelper.GetParent(d); }
            return false;
        }

        public void SetAngle(double a)
        {
            a = Math.Round(a) % 360;
            if (a > 180) a -= 360;
            if (a < -180) a += 360;
            _rot.Angle = a;
            _angle.Text = a.ToString(CultureInfo.InvariantCulture) + "°";
        }

        private static Button Small(string text, Action click)
        {
            var b = new Button
            {
                Content = text, FontSize = 10, Height = 20, MinWidth = 30, Margin = new Thickness(2, 0, 2, 0), Padding = new Thickness(3, 0, 3, 0),
                Background = Res.Hex("#DDEBFA"), BorderBrush = Res.Hex("#7FB2EA"), Cursor = Cursors.Hand
            };
            b.Click += (s, e) => click();
            return b;
        }

        private sealed class RulerFace : FrameworkElement
        {
            protected override void OnRender(DrawingContext dc)
            {
                double W = ActualWidth, H = ActualHeight;
                dc.DrawRoundedRectangle(Res.Hex("#E8F1FAFF"), new Pen(Res.Hex("#1E90FF"), 1.5), new Rect(0, 0, W, H), 4, 4);
                double ppd = VisualTreeHelper.GetDpi(this).PixelsPerDip;
                double cm = 96 / 2.54; // 1 sm DIP ilə
                var major = new Pen(Brushes.Black, 1.3); var mid = new Pen(Brushes.DimGray, 1); var minor = new Pen(Brushes.Gray, 0.7);
                var face = new Typeface("Segoe UI");
                int mm = 0;
                for (double x = 10; x <= W - 10; x += cm / 10, mm++)
                {
                    double len = mm % 10 == 0 ? 20 : mm % 5 == 0 ? 13 : 8;
                    var pen = mm % 10 == 0 ? major : mm % 5 == 0 ? mid : minor;
                    dc.DrawLine(pen, new Point(x, 0), new Point(x, len));
                    if (mm % 10 == 0)
                    {
                        var ft = new FormattedText((mm / 10).ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture, FlowDirection.LeftToRight, face, 10, Brushes.Black, ppd);
                        dc.DrawText(ft, new Point(x - ft.Width / 2, 21));
                    }
                }
            }
        }
    }

    // ======================================================================
    // Üzən simcə (ekranın kənarında kiçik yuvarlaq düymə)
    // ======================================================================
    public sealed class DockWindow : Window
    {
        private readonly Border _border;
        private bool _down, _dragged;
        private Native.POINT _start;
        public event Action Clicked;
        public event Action Moved;

        public DockWindow()
        {
            Title = "PenSync";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            ShowActivated = false;
            Topmost = true;
            Width = 62; Height = 62;
            WindowStartupLocation = WindowStartupLocation.Manual;

            var img = new Image { Source = Res.Icon256, Margin = new Thickness(7), Stretch = Stretch.Uniform };
            RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
            var grid = new Grid();
            if (img.Source != null) grid.Children.Add(img);
            else grid.Children.Add(new TextBlock { Text = "✏", FontSize = 26, Foreground = Res.Hex("#007ACC"), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center });
            _border = new Border
            {
                Background = Res.Hex("#F7FFFFFF"),
                BorderBrush = Res.Hex("#007ACC"),
                BorderThickness = new Thickness(2.5),
                CornerRadius = new CornerRadius(31),
                Cursor = Cursors.Hand,
                Child = grid,
                ToolTip = "PenSync — klik: qələmi aç / bağla. Sürüşdürmək olar. Sağ klik: menyu",
                Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 8, ShadowDepth = 1.5, Opacity = 0.4 }
            };
            Content = _border;

            SourceInitialized += (s, e) => Native.MakeToolWindow(this, true);
            MouseLeftButtonDown += (s, e) => { _down = true; _dragged = false; Native.GetCursorPos(out _start); };
            MouseMove += (s, e) =>
            {
                if (!_down || _dragged || e.LeftButton != MouseButtonState.Pressed) return;
                Native.GetCursorPos(out var c);
                if (Math.Abs(c.X - _start.X) + Math.Abs(c.Y - _start.Y) > 8)
                {
                    _dragged = true;
                    try { DragMove(); } catch { }
                    _down = false;
                    Moved?.Invoke();
                }
            };
            MouseLeftButtonUp += (s, e) =>
            {
                bool was = _down;
                _down = false;
                if (was && !_dragged) Clicked?.Invoke();
            };
        }

        public void SetActive(bool active) => _border.BorderBrush = Res.Hex(active ? "#28A745" : "#007ACC");

        public void SetRecording(bool rec) => _border.Background = Res.Hex(rec ? "#FFFFE4E4" : "#F7FFFFFF");
    }

    // ======================================================================
    // Taskbar düyməsi: proqram işləyərkən taskbar-da görünür, klik = qələmi aç/bağla
    // ======================================================================
    public sealed class TaskbarHost : Window
    {
        public event Action Activated2;
        public event Action Hotkey;
        public bool AllowClose;
        public event Action CloseRequested;

        public TaskbarHost()
        {
            Title = "PenSync";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = true;
            ShowActivated = false;
            Width = 1; Height = 1; Left = -32000; Top = -32000;
            WindowStartupLocation = WindowStartupLocation.Manual;
            WindowState = WindowState.Minimized;
            var ico = Res.IconIco ?? Res.Icon256;
            if (ico != null) Icon = ico;

            StateChanged += (s, e) =>
            {
                if (WindowState != WindowState.Minimized)
                {
                    Dispatcher.BeginInvoke(new Action(() =>
                    {
                        WindowState = WindowState.Minimized;
                        Activated2?.Invoke();
                    }), System.Windows.Threading.DispatcherPriority.Background);
                }
            };
            Closing += (s, e) =>
            {
                if (!AllowClose) { e.Cancel = true; CloseRequested?.Invoke(); }
            };
            SourceInitialized += (s, e) =>
            {
                var src = HwndSource.FromHwnd(Native.Hwnd(this));
                src?.AddHook(Hook);
                // Qlobal qısa yol: Ctrl + Alt + P → qələmi aç / bağla
                Native.RegisterHotKey(Native.Hwnd(this), 1, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, 0x50);
            };
            Closed += (s, e) => { try { Native.UnregisterHotKey(Native.Hwnd(this), 1); } catch { } };
        }

        private IntPtr Hook(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
        {
            if (msg == Native.WM_HOTKEY && wParam.ToInt32() == 1) { Hotkey?.Invoke(); handled = true; }
            return IntPtr.Zero;
        }
    }

    // ======================================================================
    // Ekrandan sahə kəsmək (dondurulmuş ekran şəkli üzərində seçim)
    // ======================================================================
    public sealed class SnipWindow : Window
    {
        public enum SnipAction { Board, Clipboard, Save }
        private readonly BitmapSource _shot;
        private readonly Native.Monitor _mon;
        private readonly Canvas _canvas;
        private readonly Rectangle _sel;
        private readonly System.Windows.Shapes.Path _shade;
        private readonly Border _size, _bar;
        private Point _start;
        private Rect _rect = Rect.Empty;
        private bool _drag;

        /// <summary>Nəticə: kəsilmiş şəkil, onun ekran sahəsi (piksel) və seçilmiş əməliyyat.</summary>
        public BitmapSource Result { get; private set; }
        public Native.RECT ResultRect { get; private set; }
        public SnipAction Action { get; private set; } = SnipAction.Board;

        public SnipWindow(BitmapSource shot, Native.Monitor mon)
        {
            _shot = shot; _mon = mon;
            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            Topmost = true;
            Cursor = Cursors.Cross;
            WindowStartupLocation = WindowStartupLocation.Manual;
            Left = mon.Bounds.Left / mon.Scale; Top = mon.Bounds.Top / mon.Scale;
            Width = mon.Bounds.Width / mon.Scale; Height = mon.Bounds.Height / mon.Scale;

            _canvas = new Canvas { Background = new ImageBrush(shot) { Stretch = Stretch.Fill } };
            _shade = new System.Windows.Shapes.Path { Fill = new SolidColorBrush(Color.FromArgb(0x88, 0, 0, 0)), IsHitTestVisible = false };
            _sel = new Rectangle { Stroke = Res.Hex("#00A8FF"), StrokeThickness = 2, StrokeDashArray = new DoubleCollection { 4, 2 }, Visibility = Visibility.Collapsed, IsHitTestVisible = false };
            _size = new Border { Background = Res.Hex("#E61E1E1E"), CornerRadius = new CornerRadius(4), Padding = new Thickness(6, 2, 6, 2), IsHitTestVisible = false, Visibility = Visibility.Collapsed, Child = new TextBlock { Foreground = Brushes.White, FontSize = 12, FontFamily = new FontFamily("Consolas") } };

            var hintRow = new StackPanel { Orientation = Orientation.Horizontal };
            hintRow.Children.Add(new TextBlock { Text = Lang.T("✂️  Kəsmək istədiyiniz sahəni seçin   •   Esc — ləğv et"), Foreground = Brushes.White, FontSize = 15, VerticalAlignment = VerticalAlignment.Center });
            hintRow.Children.Add(ActBtn("🖥 " + Lang.T("Tam ekran"), () => { _rect = new Rect(0, 0, ActualWidth, ActualHeight); Finish(SnipAction.Board); }));
            hintRow.Children.Add(ActBtn("✕", () => DialogResult = false));
            var hint = new Border { Background = Res.Hex("#E61E1E1E"), CornerRadius = new CornerRadius(8), Padding = new Thickness(14, 6, 8, 6), Child = hintRow };
            Canvas.SetTop(hint, 18);

            // Seçimdən sonra çıxan əməliyyat paneli
            var bar = new StackPanel { Orientation = Orientation.Horizontal };
            bar.Children.Add(ActBtn("📋 " + Lang.T("Lövhəyə") + " (Enter)", () => Finish(SnipAction.Board), "#007ACC"));
            bar.Children.Add(ActBtn("📄 " + Lang.T("Buferə"), () => Finish(SnipAction.Clipboard)));
            bar.Children.Add(ActBtn("💾 " + Lang.T("Saxla"), () => Finish(SnipAction.Save)));
            bar.Children.Add(ActBtn("🔁 " + Lang.T("Yenidən"), ResetSel));
            bar.Children.Add(ActBtn("✕", () => DialogResult = false));
            _bar = new Border { Background = Res.Hex("#F21E1E1E"), CornerRadius = new CornerRadius(8), Padding = new Thickness(4), Child = bar, Visibility = Visibility.Collapsed };

            _canvas.Children.Add(_shade);
            _canvas.Children.Add(_sel);
            _canvas.Children.Add(_size);
            _canvas.Children.Add(hint);
            _canvas.Children.Add(_bar);
            Content = _canvas;

            Loaded += (s, e) =>
            {
                Native.PlacePixels(this, mon.Bounds);
                Canvas.SetLeft(hint, (ActualWidth - hint.ActualWidth) / 2);
                UpdateShade(new Rect());
                Activate();
            };
            KeyDown += (s, e) =>
            {
                if (e.Key == Key.Escape) DialogResult = false;
                else if (e.Key == Key.Enter && !_rect.IsEmpty) Finish(SnipAction.Board);
            };
            MouseRightButtonUp += (s, e) => DialogResult = false; // sağ klik — ləğv
            MouseLeftButtonDown += (s, e) =>
            {
                if (IsInside(_bar, e) || IsInside(hint, e)) return;
                _start = e.GetPosition(_canvas); _drag = true;
                _bar.Visibility = Visibility.Collapsed;
                _sel.Visibility = Visibility.Visible; _size.Visibility = Visibility.Visible;
                CaptureMouse();
            };
            MouseMove += (s, e) =>
            {
                if (!_drag) return;
                var r = new Rect(_start, e.GetPosition(_canvas));
                ShowRect(r);
            };
            MouseLeftButtonUp += (s, e) =>
            {
                if (!_drag) return;
                _drag = false;
                ReleaseMouseCapture();
                var r = new Rect(_start, e.GetPosition(_canvas));
                if (r.Width < 6 || r.Height < 6) { ResetSel(); return; }
                _rect = r;
                // Paneli seçimin altına (yer yoxdursa üstünə) qoy
                _bar.Visibility = Visibility.Visible;
                _bar.UpdateLayout();
                double bx = Math.Clamp(r.Right - _bar.ActualWidth, 8, ActualWidth - _bar.ActualWidth - 8);
                double by = r.Bottom + 8 + _bar.ActualHeight < ActualHeight ? r.Bottom + 8 : Math.Max(8, r.Top - _bar.ActualHeight - 8);
                Canvas.SetLeft(_bar, bx); Canvas.SetTop(_bar, by);
            };
        }

        private static bool IsInside(FrameworkElement el, MouseEventArgs e)
        {
            if (el.Visibility != Visibility.Visible) return false;
            var p = e.GetPosition(el);
            return p.X >= 0 && p.Y >= 0 && p.X <= el.ActualWidth && p.Y <= el.ActualHeight;
        }

        private Button ActBtn(string text, Action a, string bg = "#2D2D30")
        {
            var b = new Button { Content = text, Margin = new Thickness(3, 0, 3, 0), Padding = new Thickness(10, 4, 10, 4), Foreground = Brushes.White, Background = Res.Hex(bg), BorderBrush = Res.Hex("#45454A"), Cursor = Cursors.Hand, FontSize = 13, FontFamily = new FontFamily("Segoe UI Emoji, Segoe UI") };
            b.Click += (s, e) => { e.Handled = true; a(); };
            b.PreviewMouseLeftButtonDown += (s, e) => e.Handled = false;
            return b;
        }

        private void ShowRect(Rect r)
        {
            Canvas.SetLeft(_sel, r.X); Canvas.SetTop(_sel, r.Y);
            _sel.Width = r.Width; _sel.Height = r.Height;
            UpdateShade(r);
            double sx = _shot.PixelWidth / Math.Max(1, _canvas.ActualWidth);
            ((TextBlock)_size.Child).Text = $"{Math.Round(r.Width * sx)} × {Math.Round(r.Height * sx)}";
            Canvas.SetLeft(_size, r.X); Canvas.SetTop(_size, Math.Max(0, r.Y - 24));
        }

        private void ResetSel()
        {
            _rect = Rect.Empty;
            _sel.Visibility = Visibility.Collapsed; _size.Visibility = Visibility.Collapsed; _bar.Visibility = Visibility.Collapsed;
            UpdateShade(new Rect());
        }

        private void Finish(SnipAction action)
        {
            var r = _rect;
            if (r.IsEmpty) return;
            double sx = _shot.PixelWidth / Math.Max(1, _canvas.ActualWidth);
            double sy = _shot.PixelHeight / Math.Max(1, _canvas.ActualHeight);
            int x = (int)Math.Round(r.X * sx), y = (int)Math.Round(r.Y * sy);
            int w = (int)Math.Round(r.Width * sx), h = (int)Math.Round(r.Height * sy);
            x = Math.Max(0, Math.Min(x, _shot.PixelWidth - 1)); y = Math.Max(0, Math.Min(y, _shot.PixelHeight - 1));
            w = Math.Max(1, Math.Min(w, _shot.PixelWidth - x)); h = Math.Max(1, Math.Min(h, _shot.PixelHeight - y));
            var crop = new CroppedBitmap(_shot, new Int32Rect(x, y, w, h));
            crop.Freeze();
            Result = crop;
            ResultRect = new Native.RECT(_mon.Bounds.Left + x, _mon.Bounds.Top + y, _mon.Bounds.Left + x + w, _mon.Bounds.Top + y + h);
            Action = action;
            DialogResult = true;
        }

        private void UpdateShade(Rect hole)
        {
            var full = new RectangleGeometry(new Rect(0, 0, Math.Max(1, ActualWidth), Math.Max(1, ActualHeight)));
            _shade.Data = hole.IsEmpty || hole.Width < 1 ? full : new CombinedGeometry(GeometryCombineMode.Exclude, full, new RectangleGeometry(hole));
        }
    }

    // ======================================================================
    // Lupa: kursorun ətrafını böyüdərək göstərir (klikləri buraxır — yazmağa mane olmur)
    // ======================================================================
    public sealed class MagnifierWindow : Window
    {
        private readonly Image _img = new Image { Stretch = Stretch.Fill };
        private readonly System.Windows.Threading.DispatcherTimer _timer;
        public double Zoom { get; set; } = 2.5;
        private const double SizeDip = 260;

        public MagnifierWindow()
        {
            WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize; ShowInTaskbar = false; ShowActivated = false; Topmost = true;
            Width = SizeDip; Height = SizeDip; WindowStartupLocation = WindowStartupLocation.Manual;
            RenderOptions.SetBitmapScalingMode(_img, BitmapScalingMode.NearestNeighbor);
            var grid = new Grid();
            grid.Children.Add(new Border { CornerRadius = new CornerRadius(SizeDip / 2), ClipToBounds = true, Child = _img, Background = Brushes.White });
            grid.Children.Add(new Ellipse { Stroke = Res.Hex("#007ACC"), StrokeThickness = 4 });
            grid.Children.Add(new Ellipse { Width = 6, Height = 6, Fill = Res.Hex("#FF3B30") });
            Content = grid;
            Clip = new EllipseGeometry(new Point(SizeDip / 2, SizeDip / 2), SizeDip / 2, SizeDip / 2);
            SourceInitialized += (s, e) =>
            {
                Native.MakeToolWindow(this, true);
                Native.SetClickThrough(this, true);
                Native.ExcludeFromCapture(this, true); // öz şəklini böyütməsin
            };
            _timer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMilliseconds(40) };
            _timer.Tick += (s, e) => Tick();
            IsVisibleChanged += (s, e) => { if (IsVisible) _timer.Start(); else _timer.Stop(); };
        }

        private void Tick()
        {
            try
            {
                Native.GetCursorPos(out var p);
                var m = Native.MonitorAt(p.X, p.Y);
                int px = (int)(SizeDip * m.Scale), src = Math.Max(20, (int)(px / Zoom));
                var shot = Native.CaptureScreen(new Native.RECT(p.X - src / 2, p.Y - src / 2, p.X + src / 2, p.Y + src / 2));
                _img.Source = shot;
                // Lupa kursorun yuxarı-sağında; ekranın kənarında tərs tərəfə keçir
                int x = p.X + (int)(30 * m.Scale), y = p.Y - px - (int)(30 * m.Scale);
                if (x + px > m.Bounds.Right) x = p.X - px - (int)(30 * m.Scale);
                if (y < m.Bounds.Top) y = p.Y + (int)(30 * m.Scale);
                Native.SetWindowPos(Native.Hwnd(this), Native.HWND_TOPMOST, x, y, px, px, Native.SWP_NOACTIVATE);
            }
            catch (Exception ex) { Log.Error("Magnifier", ex); _timer.Stop(); }
        }
    }
}
