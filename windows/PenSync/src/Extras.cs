using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;

namespace PenSync
{
    // ======================================================================
    // Rəng və fırça paneli: fırça növləri, qalınlıq, şəffaflıq, palitra,
    // son rənglər, HSV seçici, HEX, damcı
    // ======================================================================
    public sealed class ColorPanel : Border
    {
        private readonly AppController C;
        private readonly WrapPanel _brushes, _recent;
        private readonly Slider _size, _opacity;
        private readonly TextBlock _sizeVal, _opVal;
        private readonly InkPresenter _preview;
        private readonly Rectangle _svHue;
        private readonly Canvas _sv;
        private readonly Ellipse _svMark;
        private readonly Canvas _hue;
        private readonly Rectangle _hueMark;
        private readonly TextBox _hex;
        private readonly Border _curSwatch;
        private double _h, _s = 1, _v = 1;
        private bool _loading, _applying;

        public static readonly string[] Palette =
        {
            "#FF3B30", "#FF9500", "#FFCC00", "#34C759", "#00C7BE", "#007AFF", "#5856D6", "#AF52DE", "#FF2D55", "#8B5A2B", "#111111", "#FFFFFF",
            "#FF8A80", "#FFD180", "#FFF59D", "#B9F6CA", "#A7FFEB", "#82B1FF", "#B388FF", "#F8BBD0", "#D7CCC8", "#8E8E93", "#3A3A3C", "#1E3A5F"
        };

        private static readonly FontFamily Emoji = new FontFamily("Segoe UI Emoji, Segoe UI Symbol, Segoe UI");

        public ColorPanel(AppController c)
        {
            C = c;
            Background = Res.Hex("#F2252526");
            BorderBrush = Res.Hex("#666666");
            BorderThickness = new Thickness(1);
            CornerRadius = new CornerRadius(10);
            Padding = new Thickness(10);
            Width = 400;

            var sp = new StackPanel();
            sp.Children.Add(Header("Fırça növü"));
            _brushes = new WrapPanel();
            foreach (var (id, icon, name) in BrushKinds.All)
            {
                var content = new StackPanel { Width = 84 };
                content.Children.Add(new TextBlock { Text = icon, FontFamily = Emoji, FontSize = 18, HorizontalAlignment = HorizontalAlignment.Center, Foreground = Brushes.White });
                content.Children.Add(new TextBlock { Text = Lang.T(name), FontSize = 10.5, HorizontalAlignment = HorizontalAlignment.Center, Foreground = Brushes.White, TextTrimming = TextTrimming.CharacterEllipsis });
                var b = new Button { Content = content, Tag = id, Margin = new Thickness(2), Padding = new Thickness(2, 3, 2, 3), Background = Res.Hex("#2D2D30"), BorderBrush = Res.Hex("#45454A"), Cursor = Cursors.Hand, Focusable = false, ToolTip = Lang.T(name) };
                System.Windows.Automation.AutomationProperties.SetName(b, name);
                string bid = id;
                b.Click += (s, e) => { C.SetBrush(bid); Sync(); };
                _brushes.Children.Add(b);
            }
            sp.Children.Add(_brushes);

            sp.Children.Add(SliderRow("Qalınlıq", 1, 60, out _size, out _sizeVal, v => { if (!_loading) C.SetThicknessTo(v); UpdatePreview(); }));
            sp.Children.Add(SliderRow("Şəffaflıq", 5, 100, out _opacity, out _opVal, v => { _opVal.Text = $"{v:0}%"; if (!_loading) C.SetOpacity(v / 100.0); UpdatePreview(); }));
            _preview = new InkPresenter { Height = 44, Margin = new Thickness(0, 4, 0, 6) };
            sp.Children.Add(new Border { Background = Brushes.White, CornerRadius = new CornerRadius(6), Child = _preview, ClipToBounds = true });

            sp.Children.Add(Header("Palitra"));
            var pal = new UniformGrid { Columns = 12 };
            foreach (var hex in Palette) pal.Children.Add(Swatch(hex, 26));
            sp.Children.Add(pal);

            sp.Children.Add(Header("Son rənglər"));
            _recent = new WrapPanel { MinHeight = 26 };
            sp.Children.Add(_recent);

            sp.Children.Add(Header("Öz rənginiz"));
            var pick = new Grid { Height = 140 };
            pick.ColumnDefinitions.Add(new ColumnDefinition());
            pick.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(34) });
            _sv = new Canvas { ClipToBounds = true, Cursor = Cursors.Cross, Background = Brushes.Transparent };
            var svGrid = new Grid();
            _svHue = new Rectangle { Fill = Brushes.Red, RadiusX = 6, RadiusY = 6 };
            svGrid.Children.Add(_svHue);
            svGrid.Children.Add(new Rectangle { RadiusX = 6, RadiusY = 6, Fill = new LinearGradientBrush(Colors.White, Color.FromArgb(0, 255, 255, 255), 0) });
            svGrid.Children.Add(new Rectangle { RadiusX = 6, RadiusY = 6, Fill = new LinearGradientBrush(Color.FromArgb(0, 0, 0, 0), Colors.Black, 90) });
            _svMark = new Ellipse { Width = 14, Height = 14, Stroke = Brushes.White, StrokeThickness = 2, IsHitTestVisible = false };
            _sv.Children.Add(_svMark);
            svGrid.Children.Add(_sv);
            pick.Children.Add(svGrid);
            _hue = new Canvas { Cursor = Cursors.SizeNS, Margin = new Thickness(8, 0, 0, 0), Background = HueBrush(), ClipToBounds = true };
            _hueMark = new Rectangle { Height = 6, Width = 26, Stroke = Brushes.White, StrokeThickness = 2, IsHitTestVisible = false };
            _hue.Children.Add(_hueMark);
            Grid.SetColumn(_hue, 1);
            pick.Children.Add(_hue);
            sp.Children.Add(pick);
            Drag(_sv, (x, y) => { _s = x; _v = 1 - y; Apply(false); }, () => Apply(true));
            Drag(_hue, (x, y) => { _h = Math.Min(359.9, y * 360); Apply(false); }, () => Apply(true));

            var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 8, 0, 0) };
            _curSwatch = new Border { Width = 34, Height = 30, CornerRadius = new CornerRadius(6), BorderBrush = Brushes.White, BorderThickness = new Thickness(2), Margin = new Thickness(0, 0, 8, 0) };
            row.Children.Add(_curSwatch);
            _hex = new TextBox { Width = 100, FontFamily = new FontFamily("Consolas"), FontSize = 15, VerticalContentAlignment = VerticalAlignment.Center, Background = Res.Hex("#1B1B1C"), Foreground = Brushes.White, BorderBrush = Res.Hex("#555555"), CharacterCasing = CharacterCasing.Upper, MaxLength = 7 };
            System.Windows.Automation.AutomationProperties.SetName(_hex, "HEX rəng kodu");
            _hex.KeyDown += (s, e) => { if (e.Key == Key.Enter) ApplyHex(); };
            _hex.LostKeyboardFocus += (s, e) => ApplyHex();
            row.Children.Add(_hex);
            var eye = new Button { Content = new TextBlock { Text = Lang.T("💧 Damcı"), FontFamily = Emoji, Foreground = Brushes.White }, Margin = new Thickness(8, 0, 0, 0), Padding = new Thickness(10, 4, 10, 4), Background = Res.Hex("#2D2D30"), BorderBrush = Res.Hex("#45454A"), Cursor = Cursors.Hand, ToolTip = Lang.T("Ekrandan rəng götür") };
            eye.Click += (s, e) => C.StartEyedropper();
            row.Children.Add(eye);
            sp.Children.Add(row);

            Child = sp;
            Loaded += (s, e) => Sync();
        }

        private static TextBlock Header(string t) => new TextBlock { Text = Lang.T(t), Foreground = Res.Hex("#38BDF8"), FontWeight = FontWeights.Bold, FontSize = 12, Margin = new Thickness(0, 8, 0, 4) };

        private StackPanel SliderRow(string label, double min, double max, out Slider sl, out TextBlock val, Action<double> changed)
        {
            var p = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 4, 0, 0) };
            p.Children.Add(new TextBlock { Text = Lang.T(label), Foreground = Brushes.White, Width = 72, VerticalAlignment = VerticalAlignment.Center });
            var s = new Slider { Minimum = min, Maximum = max, Width = 250, IsSnapToTickEnabled = true, TickFrequency = 1, VerticalAlignment = VerticalAlignment.Center, Focusable = false };
            var v = new TextBlock { Foreground = Res.Hex("#FFD700"), FontWeight = FontWeights.Bold, Margin = new Thickness(8, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center, MinWidth = 40 };
            s.ValueChanged += (o, e) => { v.Text = $"{s.Value:0}"; changed(s.Value); };
            p.Children.Add(s); p.Children.Add(v);
            sl = s; val = v;
            return p;
        }

        private Button Swatch(string hex, double size)
        {
            var color = (Color)ColorConverter.ConvertFromString(hex);
            var b = new Button
            {
                Width = size, Height = size, Margin = new Thickness(2), Cursor = Cursors.Hand, Focusable = false, ToolTip = hex,
                Background = new SolidColorBrush(color),
                Template = (ControlTemplate)System.Windows.Markup.XamlReader.Parse(
                    "<ControlTemplate xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' TargetType='Button'>" +
                    "<Border Background='{TemplateBinding Background}' BorderBrush='White' BorderThickness='1.5' CornerRadius='20'/></ControlTemplate>")
            };
            System.Windows.Automation.AutomationProperties.SetName(b, "Rəng " + hex);
            b.Click += (s, e) => { C.SetColor(color); Sync(); };
            return b;
        }

        private static Brush HueBrush()
        {
            var g = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(0, 1) };
            for (int i = 0; i <= 6; i++) g.GradientStops.Add(new GradientStop(FromHsv(i * 60, 1, 1), i / 6.0));
            return g;
        }

        private static void Drag(FrameworkElement el, Action<double, double> fn, Action up)
        {
            void Go(MouseEventArgs e)
            {
                var p = e.GetPosition(el);
                fn(Math.Clamp(p.X / Math.Max(1, el.ActualWidth), 0, 1), Math.Clamp(p.Y / Math.Max(1, el.ActualHeight), 0, 1));
            }
            el.MouseLeftButtonDown += (s, e) => { el.CaptureMouse(); Go(e); e.Handled = true; };
            el.MouseMove += (s, e) => { if (el.IsMouseCaptured) Go(e); };
            el.MouseLeftButtonUp += (s, e) => { if (el.IsMouseCaptured) { el.ReleaseMouseCapture(); up(); } };
        }

        public static Color FromHsv(double h, double s, double v)
        {
            double F(double n) { double k = (n + h / 60) % 6; return v - v * s * Math.Max(0, Math.Min(Math.Min(k, 4 - k), 1)); }
            return Color.FromRgb((byte)Math.Round(F(5) * 255), (byte)Math.Round(F(3) * 255), (byte)Math.Round(F(1) * 255));
        }

        public static (double h, double s, double v) ToHsv(Color c)
        {
            double r = c.R / 255.0, g = c.G / 255.0, b = c.B / 255.0, mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b)), d = mx - mn, h = 0;
            if (d > 0) h = mx == r ? ((g - b) / d + 6) % 6 : mx == g ? (b - r) / d + 2 : (r - g) / d + 4;
            return (h * 60, mx > 0 ? d / mx : 0, mx);
        }

        private void Apply(bool recent)
        {
            _applying = true;
            try { C.SetColor(FromHsv(_h, _s, _v), recent); }
            finally { _applying = false; }
            Sync(keepHsv: true);
        }

        private void ApplyHex()
        {
            var t = _hex.Text.Trim();
            if (!t.StartsWith("#")) t = "#" + t;
            if (t.Length == 7)
            {
                try { C.SetColor((Color)ColorConverter.ConvertFromString(t)); Sync(); } catch { }
            }
        }

        /// <summary>Paneli cari vəziyyətə uyğunlaşdırır.</summary>
        public void Sync(bool keepHsv = false)
        {
            _loading = true;
            var b = C.Board;
            var col = b.Color;
            if (!keepHsv && !_applying) (_h, _s, _v) = ToHsv(col);
            foreach (Button x in _brushes.Children)
                x.Background = Res.Hex((string)x.Tag == b.Brush && b.Tool == Tool.Pen ? "#007ACC" : "#2D2D30");
            _size.Value = Math.Clamp(b.Thickness, 1, 60); _sizeVal.Text = $"{b.Thickness:0}";
            _opacity.Value = Math.Round(b.Opacity * 100); _opVal.Text = $"{b.Opacity * 100:0}%";
            _svHue.Fill = new SolidColorBrush(FromHsv(_h, 1, 1));
            double w = Math.Max(1, _sv.ActualWidth), h = Math.Max(1, _sv.ActualHeight);
            Canvas.SetLeft(_svMark, _s * w - 7); Canvas.SetTop(_svMark, (1 - _v) * h - 7);
            _svMark.Stroke = _v > 0.5 ? Brushes.Black : Brushes.White;
            Canvas.SetTop(_hueMark, _h / 360 * Math.Max(1, _hue.ActualHeight) - 3); Canvas.SetLeft(_hueMark, 1);
            _curSwatch.Background = new SolidColorBrush(col);
            if (!_hex.IsKeyboardFocused) _hex.Text = $"#{col.R:X2}{col.G:X2}{col.B:X2}";
            _recent.Children.Clear();
            foreach (var hex in C.Settings.RecentColors ?? new List<string>()) { try { _recent.Children.Add(Swatch(hex, 22)); } catch { } }
            _loading = false;
            UpdatePreview();
        }

        private void UpdatePreview()
        {
            if (_preview == null || C.Board == null) return;
            var b = C.Board;
            var pts = new StylusPointCollection();
            double w = Math.Max(200, _preview.ActualWidth > 0 ? _preview.ActualWidth : 370);
            for (int i = 0; i <= 40; i++)
            {
                double t = i / 40.0;
                pts.Add(new StylusPoint(14 + t * (w - 28), 22 + Math.Sin(t * Math.PI * 2) * 9, (float)(0.3 + 0.5 * Math.Sin(t * Math.PI))));
            }
            var da = new DrawingAttributes { Color = Color.FromArgb((byte)(255 * b.Opacity), b.Color.R, b.Color.G, b.Color.B), FitToCurve = true };
            string brush = b.Brush == "laser" ? "neon" : b.Brush;
            BrushKinds.Configure(da, brush, Math.Min(b.Thickness, 14));
            _preview.Strokes.Clear();
            _preview.Strokes.Add(brush == "pen" || brush == "calli" ? new Stroke(pts, da) : new BrushStroke(pts, da));
        }
    }

    // ======================================================================
    // Spotlight və pərdə (təqdimat zamanı ekranın bir hissəsini göstər / gizlət)
    // ======================================================================
    public sealed class CoverWindow : Window
    {
        public enum Mode { Spot, Curtain }
        public Mode CurrentMode { get; private set; }
        private readonly Canvas _canvas;
        private readonly System.Windows.Shapes.Path _shade;
        private readonly Border _handle;
        private Point _spot;
        private double _r = 170, _curtainY;
        private bool _drag;
        private Point _grab, _spotAtGrab;
        public event Action Closed2;

        public CoverWindow()
        {
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            Topmost = true;
            WindowStartupLocation = WindowStartupLocation.Manual;
            _canvas = new Canvas { Background = new SolidColorBrush(Color.FromArgb(1, 0, 0, 0)) };
            _shade = new System.Windows.Shapes.Path { Fill = new SolidColorBrush(Color.FromArgb(0xDC, 0, 0, 0)), IsHitTestVisible = false };
            _handle = new Border
            {
                Background = Res.Hex("#1E1E1E"), CornerRadius = new CornerRadius(8), Padding = new Thickness(14, 4, 14, 4), IsHitTestVisible = false,
                BorderBrush = Res.Hex("#FFCC00"), BorderThickness = new Thickness(2),
                Child = new TextBlock { Text = Lang.T("⇕ dartın   •   Esc — bağla"), Foreground = Brushes.White, FontSize = 14 }
            };
            _canvas.Children.Add(_shade);
            _canvas.Children.Add(_handle);
            Content = _canvas;
            Cursor = Cursors.SizeAll;

            SourceInitialized += (s, e) => Native.MakeToolWindow(this, false);
            KeyDown += (s, e) => { if (e.Key == Key.Escape) Close(); };
            MouseRightButtonUp += (s, e) => Close();
            Closed += (s, e) => Closed2?.Invoke();
            MouseLeftButtonDown += (s, e) =>
            {
                _drag = true; _grab = e.GetPosition(_canvas); _spotAtGrab = _spot;
                if (CurrentMode == Mode.Curtain) { _curtainY = _grab.Y; Redraw(); }
                CaptureMouse();
            };
            MouseMove += (s, e) =>
            {
                if (!_drag) return;
                var p = e.GetPosition(_canvas);
                if (CurrentMode == Mode.Spot) _spot = _spotAtGrab + (p - _grab);
                else _curtainY = Math.Clamp(p.Y, 0, ActualHeight);
                Redraw();
            };
            MouseLeftButtonUp += (s, e) => { _drag = false; ReleaseMouseCapture(); };
            MouseWheel += (s, e) => { if (CurrentMode == Mode.Spot) { _r = Math.Clamp(_r * (e.Delta > 0 ? 1.12 : 0.89), 50, 900); Redraw(); } };
            SizeChanged += (s, e) => Redraw();
        }

        public void ShowOn(Native.Monitor m, Mode mode)
        {
            Left = m.Bounds.Left / m.Scale; Top = m.Bounds.Top / m.Scale;
            Width = m.Bounds.Width / m.Scale; Height = m.Bounds.Height / m.Scale;
            if (!IsVisible) Show();
            Native.PlacePixels(this, m.Bounds);
            SetMode(mode);
            Activate();
        }

        public void SetMode(Mode mode)
        {
            CurrentMode = mode;
            UpdateLayout();
            _spot = new Point(ActualWidth / 2, ActualHeight / 2);
            _curtainY = ActualHeight * 0.5;
            Cursor = mode == Mode.Spot ? Cursors.SizeAll : Cursors.SizeNS;
            Redraw();
        }

        private void Redraw()
        {
            double w = Math.Max(1, ActualWidth), h = Math.Max(1, ActualHeight);
            var full = new RectangleGeometry(new Rect(0, 0, w, h));
            if (CurrentMode == Mode.Spot)
            {
                _shade.Data = new CombinedGeometry(GeometryCombineMode.Exclude, full, new EllipseGeometry(_spot, _r, _r));
                _handle.Visibility = Visibility.Collapsed;
            }
            else
            {
                _shade.Data = new RectangleGeometry(new Rect(0, 0, w, Math.Max(0, _curtainY)));
                _shade.Fill = new SolidColorBrush(Color.FromRgb(0x2B, 0x2B, 0x2E));
                _handle.Visibility = Visibility.Visible;
                _handle.UpdateLayout();
                Canvas.SetLeft(_handle, (w - _handle.ActualWidth) / 2);
                Canvas.SetTop(_handle, Math.Max(0, _curtainY - 2));
                return;
            }
            _shade.Fill = new SolidColorBrush(Color.FromArgb(0xDC, 0, 0, 0));
        }
    }

    // ======================================================================
    // Taymer / saniyəölçən
    // ======================================================================
    public sealed class TimerWindow : Window
    {
        private readonly TextBlock _display;
        private readonly Button _go;
        private readonly DispatcherTimer _tick;
        private bool _down = true, _running;
        private TimeSpan _total = TimeSpan.FromMinutes(5), _base = TimeSpan.Zero;
        private DateTime _startAt;

        [DllImport("kernel32.dll")] private static extern bool Beep(int freq, int ms);

        public TimerWindow()
        {
            Title = "PenSync — Taymer";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            Topmost = true;
            SizeToContent = SizeToContent.WidthAndHeight;
            WindowStartupLocation = WindowStartupLocation.Manual;

            _display = new TextBlock { Text = "05:00", FontFamily = new FontFamily("Consolas"), FontSize = 40, FontWeight = FontWeights.Bold, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(6, 0, 6, 4), Cursor = Cursors.SizeAll };
            _display.MouseLeftButtonDown += (s, e) => { try { DragMove(); } catch { } };
            var presets = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center };
            foreach (var (label, min) in new[] { ("1", 1), ("3", 3), ("5", 5), ("10", 10), ("15", 15) })
                presets.Children.Add(Btn(label, $"{min} dəqiqə", () => Set(min)));
            presets.Children.Add(Btn("⚙", "İstədiyiniz vaxt (dəqiqə, ya da dəq:san)", AskCustom));
            presets.Children.Add(Btn("⏱", "Saniyəölçən", () => Set(0)));
            var ctrl = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 4, 0, 0) };
            _go = Btn("▶", "Başlat / dayandır", Toggle);
            _go.Background = Res.Hex("#1F6F33");
            ctrl.Children.Add(_go);
            ctrl.Children.Add(Btn("↺", "Sıfırla", () => Set(_down ? (int)_total.TotalMinutes : 0)));
            ctrl.Children.Add(Btn("✕", "Bağla", Hide));
            var sp = new StackPanel();
            sp.Children.Add(_display); sp.Children.Add(presets); sp.Children.Add(ctrl);
            Content = new Border { Background = Res.Hex("#F21E1E1E"), BorderBrush = Res.Hex("#555555"), BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(12), Padding = new Thickness(8), Margin = new Thickness(6), Child = sp, Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 10, ShadowDepth = 2, Opacity = 0.45 } };
            _tick = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(250) };
            _tick.Tick += (s, e) => Update();
            SourceInitialized += (s, e) => Native.MakeToolWindow(this, true);
            Update();
        }

        private Button Btn(string text, string tip, Action a)
        {
            var b = new Button { Content = text, ToolTip = Lang.T(tip), MinWidth = 36, Height = 30, Margin = new Thickness(2), Foreground = Brushes.White, Background = Res.Hex("#2D2D30"), BorderBrush = Res.Hex("#45454A"), Cursor = Cursors.Hand, Focusable = false, FontSize = 14 };
            System.Windows.Automation.AutomationProperties.SetName(b, tip);
            b.Click += (s, e) => a();
            return b;
        }

        private TimeSpan Elapsed => _running ? _base + (DateTime.Now - _startAt) : _base;

        private void Set(int minutes)
        {
            _tick.Stop(); _running = false; _base = TimeSpan.Zero;
            _down = minutes > 0; _total = TimeSpan.FromMinutes(minutes);
            _go.Content = "▶";
            _display.Foreground = Brushes.White;
            Update();
        }

        private void SetExact(double minutes)
        {
            _tick.Stop(); _running = false; _base = TimeSpan.Zero;
            _down = minutes > 0; _total = TimeSpan.FromMinutes(minutes);
            _go.Content = "▶";
            _display.Foreground = Brushes.White;
            Update();
        }

        private void AskCustom()
        {
            string def = ((int)Math.Round(_total.TotalMinutes)).ToString();
            string v = InputDialog.Ask(this, Lang.T("Taymer"), Lang.T("Neçə dəqiqə? (məs. 20 — ya da 1:30)"), def);
            if (string.IsNullOrWhiteSpace(v)) return;
            v = v.Trim();
            double min;
            var ci = System.Globalization.CultureInfo.InvariantCulture;
            if (v.Contains(':'))
            {
                var parts = v.Split(':');
                double.TryParse(parts[0], System.Globalization.NumberStyles.Any, ci, out double mm);
                double ss = 0; if (parts.Length > 1) double.TryParse(parts[1], System.Globalization.NumberStyles.Any, ci, out ss);
                min = mm + ss / 60;
            }
            else double.TryParse(v.Replace(',', '.'), System.Globalization.NumberStyles.Any, ci, out min);
            if (min > 0) SetExact(min);
        }

        private void Toggle()
        {
            if (_running) { _base = Elapsed; _running = false; _tick.Stop(); _go.Content = "▶"; }
            else
            {
                if (_down && _base >= _total) _base = TimeSpan.Zero;
                _display.Foreground = Brushes.White;
                _startAt = DateTime.Now; _running = true; _tick.Start(); _go.Content = "⏸";
            }
            Update();
        }

        private void Update()
        {
            var t = _down ? _total - Elapsed : Elapsed;
            if (_down && t <= TimeSpan.Zero && _running)
            {
                _running = false; _tick.Stop(); _base = _total; _go.Content = "▶";
                _display.Foreground = Brushes.Red;
                Task.Run(() => { try { Beep(880, 250); Beep(880, 250); Beep(1175, 450); } catch { } });
                t = TimeSpan.Zero;
            }
            if (t < TimeSpan.Zero) t = TimeSpan.Zero;
            _display.Text = $"{(int)t.TotalMinutes:00}:{t.Seconds:00}";
        }
    }

    // ======================================================================
    // Sadə mətn daxil etmə dialoqu
    // ======================================================================
    public static class InputDialog
    {
        public static string Ask(Window owner, string title, string prompt, string value)
        {
            var w = new Window
            {
                Title = Lang.T(title), Owner = owner, SizeToContent = SizeToContent.WidthAndHeight, ResizeMode = ResizeMode.NoResize,
                WindowStartupLocation = owner != null ? WindowStartupLocation.CenterOwner : WindowStartupLocation.CenterScreen,
                Topmost = true, ShowInTaskbar = false, FontFamily = new FontFamily("Segoe UI"), FontSize = 14
            };
            var tb = new TextBox { Text = value ?? "", MinWidth = 340, Margin = new Thickness(0, 8, 0, 12), Padding = new Thickness(6), FontSize = 16 };
            var ok = new Button { Content = Lang.T("✔ Hazır"), IsDefault = true, MinWidth = 90, Margin = new Thickness(0, 0, 8, 0), Padding = new Thickness(8, 4, 8, 4) };
            var cancel = new Button { Content = Lang.T("Ləğv et"), IsCancel = true, MinWidth = 90, Padding = new Thickness(8, 4, 8, 4) };
            string result = null;
            ok.Click += (s, e) => { result = tb.Text.Trim(); w.DialogResult = true; };
            var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            buttons.Children.Add(ok); buttons.Children.Add(cancel);
            var sp = new StackPanel { Margin = new Thickness(16) };
            sp.Children.Add(new TextBlock { Text = Lang.T(prompt), TextWrapping = TextWrapping.Wrap, MaxWidth = 420 });
            sp.Children.Add(tb); sp.Children.Add(buttons);
            w.Content = sp;
            w.Loaded += (s, e) => { tb.Focus(); tb.SelectAll(); };
            return w.ShowDialog() == true ? result : null;
        }
    }

    // ======================================================================
    // Damcı: ekran şəklindən rəng götürmək
    // ======================================================================
    public sealed class EyedropWindow : Window
    {
        public Color? Picked { get; private set; }
        private readonly BitmapSource _shot;
        private readonly Border _swatch;
        private readonly TextBlock _label;

        public EyedropWindow(BitmapSource shot, Native.Monitor m)
        {
            _shot = shot;
            WindowStyle = WindowStyle.None; ResizeMode = ResizeMode.NoResize; ShowInTaskbar = false; Topmost = true;
            WindowStartupLocation = WindowStartupLocation.Manual; Cursor = Cursors.Cross;
            Left = m.Bounds.Left / m.Scale; Top = m.Bounds.Top / m.Scale; Width = m.Bounds.Width / m.Scale; Height = m.Bounds.Height / m.Scale;
            var canvas = new Canvas { Background = new ImageBrush(shot) { Stretch = Stretch.Fill } };
            _label = new TextBlock { Foreground = Brushes.White, FontFamily = new FontFamily("Consolas"), FontSize = 13, Margin = new Thickness(6, 0, 2, 0), VerticalAlignment = VerticalAlignment.Center };
            var inner = new StackPanel { Orientation = Orientation.Horizontal };
            var sw = new Border { Width = 34, Height = 34, CornerRadius = new CornerRadius(17), BorderBrush = Brushes.White, BorderThickness = new Thickness(2) };
            inner.Children.Add(sw); inner.Children.Add(_label);
            _swatch = new Border { Background = Res.Hex("#E61E1E1E"), CornerRadius = new CornerRadius(20), Padding = new Thickness(4), Child = inner, IsHitTestVisible = false };
            canvas.Children.Add(_swatch);
            var hint = new Border { Background = Res.Hex("#E61E1E1E"), CornerRadius = new CornerRadius(8), Padding = new Thickness(14, 8, 14, 8), IsHitTestVisible = false, Child = new TextBlock { Text = Lang.T("💧 Rəngi götürmək istədiyiniz yerə klikləyin   •   Esc — ləğv et"), Foreground = Brushes.White, FontSize = 15 } };
            Canvas.SetTop(hint, 18); Canvas.SetLeft(hint, 40);
            canvas.Children.Add(hint);
            Content = canvas;
            Loaded += (s, e) => { Native.PlacePixels(this, m.Bounds); Activate(); };
            KeyDown += (s, e) => { if (e.Key == Key.Escape) DialogResult = false; };
            MouseRightButtonUp += (s, e) => DialogResult = false; // sağ klik — ləğv
            MouseMove += (s, e) =>
            {
                var p = e.GetPosition(canvas);
                var c = Sample(p, canvas);
                sw.Background = new SolidColorBrush(c);
                _label.Text = $"#{c.R:X2}{c.G:X2}{c.B:X2}";
                Canvas.SetLeft(_swatch, p.X + 18); Canvas.SetTop(_swatch, p.Y + 18);
            };
            MouseLeftButtonUp += (s, e) => { Picked = Sample(e.GetPosition(canvas), canvas); DialogResult = true; };
        }

        private Color Sample(Point p, FrameworkElement canvas)
        {
            int x = (int)Math.Clamp(p.X * _shot.PixelWidth / Math.Max(1, canvas.ActualWidth), 0, _shot.PixelWidth - 1);
            int y = (int)Math.Clamp(p.Y * _shot.PixelHeight / Math.Max(1, canvas.ActualHeight), 0, _shot.PixelHeight - 1);
            var px = new byte[4];
            _shot.CopyPixels(new Int32Rect(x, y, 1, 1), px, 4, 0);
            return Color.FromRgb(px[2], px[1], px[0]);
        }
    }
}

namespace PenSync
{
    // ======================================================================
    // Proyektor (ikinci ekran): yalnız təmiz lövhə — alətlər paneli görünmür
    // ======================================================================
    public sealed class ProjectorWindow : System.Windows.Window
    {
        public ProjectorWindow(System.Windows.UIElement boardVisual, Native.Monitor m)
        {
            Title = "PenSync — Proyektor";
            WindowStyle = System.Windows.WindowStyle.None;
            ResizeMode = System.Windows.ResizeMode.NoResize;
            ShowInTaskbar = false;
            ShowActivated = false;
            Background = System.Windows.Media.Brushes.White;
            WindowStartupLocation = System.Windows.WindowStartupLocation.Manual;
            Left = m.Bounds.Left / m.Scale; Top = m.Bounds.Top / m.Scale;
            Width = m.Bounds.Width / m.Scale; Height = m.Bounds.Height / m.Scale;
            // Canlı güzgü: lövhədə nə çəkilirsə dərhal burada görünür
            Content = new System.Windows.Shapes.Rectangle
            {
                Fill = new System.Windows.Media.VisualBrush(boardVisual) { Stretch = System.Windows.Media.Stretch.Uniform }
            };
            SourceInitialized += (s, e) => { Native.MakeToolWindow(this, true); Native.PlacePixels(this, m.Bounds); };
        }
    }
}
