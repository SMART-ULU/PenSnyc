using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>Üzən alətlər paneli (ayrıca pəncərə: işləmə rejimində də kliklənir).</summary>
    public sealed class ToolbarWindow : Window
    {
        private readonly AppController C;
        private Board B => C.Board;

        private readonly Style _btnStyle;
        private readonly StackPanel _outer;
        private readonly WrapPanel _main;
        private readonly Border _chrome;
        private readonly Dictionary<Tool, Button> _toolBtns = new Dictionary<Tool, Button>();
        private Button _btnDesktop, _btnRuler, _btnSymbols, _btnRec, _btnPause, _btnUndo, _btnRedo, _btnShapes, _btnEraser, _btnPage, _btnColor;
        private TextBlock _zoomTxt;
        private Button _btnZoom;

        private MenuItem LangMenu()
        {
            var root = new MenuItem { Header = "🌐  Dil / Language / Язык" };
            foreach (var (code, name) in new[] { ("az", "Azərbaycan"), ("en", "English"), ("ru", "Русский") })
            {
                var c = code;
                var mi = new MenuItem { Header = name, IsCheckable = true, IsChecked = C.Settings.Language == code };
                mi.Click += (s, e) => C.SetLanguage(c);
                root.Items.Add(mi);
            }
            return root;
        }

        private TextBlock _thickTxt, _recIcon, _recTimer, _eraserGlyph, _pauseGlyph;
        private StackPanel _thickGroup;   // − 4px + qrupu (ölçü göstəricisi) — köçürülə/gizlədilə bilir
        private int _thickStartIndex;     // qrupun ilkin (sol) mövqeyi
        private Border _colorDot, _bgDot;
        private Button _btnBg;                 // fon rəngi işarəsi
        private Popup _penFly, _bgFly;         // qələm/fon rəng flyout-ları
        private WrapPanel _penFlyWrap, _bgFlyWrap;
        private System.Windows.Threading.DispatcherTimer _flyTimer;
        private Popup _colorPopup;
        private Border _shapePanel, _textPanel, _symbolPanel;
        private WrapPanel _symbolButtons;
        private readonly List<FrameworkElement> _separators = new List<FrameworkElement>();
        private bool _dragEdit;              // alətləri sürüşdürmə rejimi
        private Button _dragBtn;             // sürüşdürülən düymə
        private Window _dragDoneWin;         // "Bitir" düyməsi pəncərəsi

        public static readonly string[] Palette =
        {
            "#FF3B30", "#007AFF", "#34C759", "#FFCC00", "#FF9500", "#AF52DE",
            "#FF2D55", "#5AC8FA", "#8B5A2B", "#111111", "#8E8E93", "#FFFFFF"
        };

        public ToolbarWindow(AppController c)
        {
            C = c;
            Title = "PenSync — Alətlər";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize;
            ShowInTaskbar = false;
            Topmost = true;
            SizeToContent = SizeToContent.WidthAndHeight;
            WindowStartupLocation = WindowStartupLocation.Manual;
            UseLayoutRounding = true;
            FontFamily = new FontFamily("Segoe UI");

            _btnStyle = (Style)XamlReader.Parse(BtnStyleXaml);

            _main = new WrapPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            _outer = new StackPanel { Orientation = Orientation.Vertical };
            _outer.Children.Add(_main);
            _chrome = new Border
            {
                Background = Res.Hex("#F21E1E1E"),
                BorderBrush = Res.Hex("#555555"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(5, 4, 5, 4),
                Child = _outer,
                Margin = new Thickness(6),
                Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 12, ShadowDepth = 2, Opacity = 0.45 }
            };
            Content = _chrome;

            BuildMain();
            BuildShapePanel();
            BuildTextPanel();
            BuildSymbolPanel();
            BuildColorPopup();

            SourceInitialized += (s, e) => Native.MakeToolWindow(this, false);
            PreviewKeyDown += (s, e) => C.HandleKey(e);
            B.SelectionChanged += UpdateSelectionPanels;
            ApplyOrientation();
            ApplyScale();
        }

        // ------------------------------------------------------------------
        private const string BtnStyleXaml = @"
<Style xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml' TargetType='Button'>
  <Setter Property='Background' Value='#2D2D30'/>
  <Setter Property='Foreground' Value='White'/>
  <Setter Property='BorderBrush' Value='#45454A'/>
  <Setter Property='BorderThickness' Value='1'/>
  <Setter Property='Padding' Value='3,2'/>
  <Setter Property='Margin' Value='1'/>
  <Setter Property='MinWidth' Value='28'/>
  <Setter Property='MinHeight' Value='28'/>
  <Setter Property='Cursor' Value='Hand'/>
  <Setter Property='Focusable' Value='False'/>
  <Setter Property='FontSize' Value='12'/>
  <Setter Property='Template'>
    <Setter.Value>
      <ControlTemplate TargetType='Button'>
        <Border x:Name='b' Background='{TemplateBinding Background}' BorderBrush='{TemplateBinding BorderBrush}' BorderThickness='{TemplateBinding BorderThickness}' CornerRadius='6' Padding='{TemplateBinding Padding}'>
          <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/>
        </Border>
        <ControlTemplate.Triggers>
          <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='BorderBrush' Value='#8A8A90'/></Trigger>
          <Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Opacity' Value='0.7'/></Trigger>
          <Trigger Property='IsEnabled' Value='False'><Setter TargetName='b' Property='Opacity' Value='0.35'/></Trigger>
        </ControlTemplate.Triggers>
      </ControlTemplate>
    </Setter.Value>
  </Setter>
</Style>";

        private static readonly FontFamily IconFont = new FontFamily("Segoe UI Emoji, Segoe UI Symbol, Segoe UI");
        private static readonly Brush Normal = Res.Hex("#2D2D30");
        private static readonly Brush Active = Res.Hex("#007ACC");
        private static readonly Brush Green = Res.Hex("#28A745");

        private Button Btn(string glyph, string tip, string fg, Action click, double size = 15)
        {
            var tb = new TextBlock { Text = glyph, FontFamily = IconFont, FontSize = size, Foreground = Res.Hex(fg), HorizontalAlignment = HorizontalAlignment.Center };
            return Btn(tb, tip, click);
        }

        private Button Btn(object content, string tip, Action click)
        {
            string key = tip;   // sabit açar (dildən asılı olmayan mənbə mətni) — panel ayarları üçün
            tip = Lang.T(tip);
            if (content is TextBlock ctb && ctb.Text.Length > 2) ctb.Text = Lang.T(ctb.Text);
            var b = new Button { Style = _btnStyle, Content = content, ToolTip = tip, Tag = key };
            System.Windows.Automation.AutomationProperties.SetName(b, tip);
            System.Windows.Automation.AutomationProperties.SetHelpText(b, tip);
            b.Click += (s, e) =>
            {
                try { click(); }
                catch (Exception ex) { Log.Error("Toolbar click", ex); C.ShowError(ex); }
            };
            return b;
        }

        private void Sep()
        {
            var s = new Border { Background = Res.Hex("#555555"), Margin = new Thickness(3, 4, 3, 4) };
            _separators.Add(s);
            _main.Children.Add(s);
        }

        private void Add(UIElement e) => _main.Children.Add(e);

        private void BuildMain()
        {
            // Sürüşdürmə tutacağı
            var handle = Btn("⠿", "Paneli sürüşdürün", "#A0A0A0", () => { }, 15);
            handle.Cursor = Cursors.SizeAll;
            handle.PreviewMouseLeftButtonDown += (s, e) =>
            {
                try { DragMove(); } catch { }
                C.SaveToolbarPosition();
                e.Handled = true;
            };
            Add(handle);

            // Bağlama düymələri HƏMİŞƏ əvvəldə: panel ekrana sığmasa belə görünsün
            var exit = Btn("✕", "Proqramdan çıx", "#FFFFFF", C.Exit, 14);
            exit.Background = Res.Hex("#C42B1C");
            Add(exit);
            Add(Btn("⏬", "Qələmi bağla — ekranda yalnız simcə qalsın (Esc iki dəfə)", "#FBBF24", C.HideBoard, 14));
            Sep();

            _btnDesktop = Btn("🖱️", "İşləmə rejimi — ekrandakı proqramlara klikləmək üçün (F10)", "#4ADE80", () => C.SetDesktopMode(!C.DesktopMode));
            Add(_btnDesktop);
            Sep();

            AddTool(Tool.Select, "✋", "Seç, sürüşdür, ölçüsünü dəyiş (çərçivə çəkin və ya obyektə klikləyin)", "#FACC15");
            AddTool(Tool.Pen, BrushKinds.Icon(B.Brush), "Qələm / fırça (P). Yenidən basın: fırça növləri, rəng, şəffaflıq", "#FF6B6B");
            AddTool(Tool.Marker, "🖍️", "Marker — şəffaf işarələyici (M)", "#FDE047");

            _eraserGlyph = new TextBlock { Text = "🧹", FontFamily = IconFont, FontSize = 15, Foreground = Res.Hex("#FB7185") };
            _btnEraser = Btn(_eraserGlyph, "Pozan (E). Yenidən basın: ölçü və rejim", () =>
            {
                if (B.Tool == Tool.Eraser) { ShowEraserMenu(_btnEraser); return; }
                C.SetTool(Tool.Eraser);
            });
            _toolBtns[Tool.Eraser] = _btnEraser;
            Add(_btnEraser);

            AddTool(Tool.Text, "🔤", "Mətn yaz (T) — lövhəyə klikləyin", "#60A5FA");
            AddTool(Tool.Note, "📝", "Yapışqan qeyd", "#FCD34D");

            _btnShapes = Btn("🔷", "2D və 3D həndəsi fiqurlar", "#38BDF8", Gate("Fiqurlar", ShowShapesMenu));
            Add(_btnShapes);
            Sep();

            // Rəng işarələri: qələm rəngi + fon rəngi (yaxınlaşanda 6 rəng açılır)
            _colorDot = new Border { Width = 14, Height = 14, CornerRadius = new CornerRadius(7), BorderBrush = Brushes.White, BorderThickness = new Thickness(1.5), Background = new SolidColorBrush(B.Color) };
            var penContent = new StackPanel { Orientation = Orientation.Horizontal };
            penContent.Children.Add(new TextBlock { Text = "✒️", FontFamily = IconFont, FontSize = 14, VerticalAlignment = VerticalAlignment.Center });
            penContent.Children.Add(new Border { Width = 3 });
            penContent.Children.Add(_colorDot);
            _btnColor = Btn(penContent, "Qələm rəngi — yaxınlaşdırın, rənglər açılır", () => ToggleFly(true));
            Add(_btnColor);

            _bgDot = new Border { Width = 14, Height = 14, CornerRadius = new CornerRadius(7), BorderBrush = Brushes.White, BorderThickness = new Thickness(1.5), Background = BgDotBrush() };
            var bgContent = new StackPanel { Orientation = Orientation.Horizontal };
            bgContent.Children.Add(new TextBlock { Text = "🪣", FontFamily = IconFont, FontSize = 14, VerticalAlignment = VerticalAlignment.Center });
            bgContent.Children.Add(new Border { Width = 3 });
            bgContent.Children.Add(_bgDot);
            _btnBg = Btn(bgContent, "Lövhə / ekran fonu rəngi — yaxınlaşdırın, rənglər açılır", () => ToggleFly(false));
            Add(_btnBg);

            BuildColorFlyouts();

            var minus = Btn("−", "Qalınlığı azalt ([)", "#38BDF8", () => C.ChangeThickness(-1), 14);
            minus.MinWidth = 24;
            _thickTxt = new TextBlock { Foreground = Res.Hex("#E2E8F0"), FontSize = 11, FontWeight = FontWeights.SemiBold, VerticalAlignment = VerticalAlignment.Center, HorizontalAlignment = HorizontalAlignment.Center, MinWidth = 28, TextAlignment = TextAlignment.Center, Margin = new Thickness(1, 0, 1, 0), Background = Brushes.Transparent, ToolTip = "Qalınlıq (təkərlə dəyişin · sağ klik: köçür/gizlət)" };
            _thickTxt.MouseWheel += (s, e) => C.ChangeThickness(e.Delta > 0 ? 1 : -1);
            _thickTxt.MouseRightButtonUp += (s, e) => { e.Handled = true; ShowThicknessMenu(_thickTxt); };
            var plus = Btn("+", "Qalınlığı artır (])", "#38BDF8", () => C.ChangeThickness(+1), 14);
            plus.MinWidth = 24;
            _thickGroup = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            _thickGroup.Children.Add(minus);
            _thickGroup.Children.Add(_thickTxt);
            _thickGroup.Children.Add(plus);
            _thickStartIndex = _main.Children.Count;
            Add(_thickGroup);
            PlaceThickGroup();
            Sep();

            _btnRuler = Btn("📏", "Xətkeş (kənarından çəkilən xətt düz olur)", "#34D399", Gate("Xətkeş", C.ToggleRuler));
            Add(_btnRuler);
            _btnSymbols = Btn("∑", "Fənn simvolları: riyaziyyat, fizika, kimya, informatika", "#C084FC", Gate("Fənn simvolları", ToggleSymbols), 16);
            Add(_btnSymbols);
            _toolBtns[Tool.Ocr] = Btn("✍️", "Əl yazısını çap mətninə çevir (yazının üstündən çərçivə çəkin, ya da klikləyin)", "#34D399", Gate("Əl yazısı → mətn", C.StartOcr));
            Add(_toolBtns[Tool.Ocr]);
            Add(Btn("✂️", "Ekrandan sahə kəs (test, şəkil)", "#FBBF24", Gate("Ekran kəsmə", C.Snip)));
            Add(Btn("🖼️", "Şəkil əlavə et", "#F472B6", Gate("Şəkil", C.ImportImage)));
            Sep();

            _btnUndo = Btn("↩️", "Geri al (Ctrl+Z)", "#38BDF8", () => { B.Undo(); Refresh(); });
            _btnRedo = Btn("↪️", "İrəli al (Ctrl+Y)", "#38BDF8", () => { B.Redo(); Refresh(); });
            Add(_btnUndo); Add(_btnRedo);
            Add(Btn("🗑️", "Səhifəni təmizlə (geri almaq olar)", "#F87171", () => { B.ClearPage(); Refresh(); }));
            Sep();

            Add(Btn("◀", "Əvvəlki səhifə (PageUp)", "#CBD5E1", () => C.GoPage(-1), 12));
            _btnPage = Btn(new TextBlock { Text = "1/1", FontSize = 11, FontWeight = FontWeights.Bold, Foreground = Brushes.White }, "Səhifələr — aşağıda səhifə zolağını aç / bağla", C.TogglePageStrip);
            Add(_btnPage);
            Add(Btn("▶", "Növbəti səhifə (PageDown). Son səhifədə: yeni səhifə", "#CBD5E1", () => C.GoPage(+1), 12));
            _zoomTxt = new TextBlock { Text = "100%", FontSize = 11, FontWeight = FontWeights.Bold, Foreground = Brushes.White };
            _btnZoom = Btn(_zoomTxt, "Böyütmə: Ctrl + təkər, iki barmaq. Klik — 100%-ə qaytar (Ctrl+0)", C.ResetZoom);
            Add(_btnZoom);
            Button bgBtn = null; bgBtn = Btn("▦", "Lövhə fonu", "#93C5FD", () => ShowBackgroundMenu(bgBtn), 15); Add(bgBtn);
            Sep();

            _recIcon = new TextBlock { Text = "⏺", FontFamily = IconFont, FontSize = 15, Foreground = Res.Hex("#EF4444"), VerticalAlignment = VerticalAlignment.Center };
            _recTimer = new TextBlock { FontSize = 11, FontWeight = FontWeights.Bold, Foreground = Res.Hex("#FCA5A5"), Margin = new Thickness(4, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center, Visibility = Visibility.Collapsed };
            var recContent = new StackPanel { Orientation = Orientation.Horizontal };
            recContent.Children.Add(_recIcon); recContent.Children.Add(_recTimer);
            _btnRec = Btn(recContent, "Səsli video izah qeydi: başlat / dayandır (F9)", Gate("Video izah", C.ToggleRecording));
            _toggles["spot"] = Btn("🔦", "Spotlight: yalnız bir hissəni işıqlandır (yenidən basın: bağla)", "#FDE68A", Gate("Spotlight", C.ToggleSpotlight));
            Add(_toggles["spot"]);
            _toggles["curtain"] = Btn("▤", "Pərdə: cavabı örtüb tədricən aç (yenidən basın: bağla)", "#CBD5E1", Gate("Pərdə", C.ToggleCurtain), 16);
            Add(_toggles["curtain"]);
            _toggles["magnifier"] = Btn("🔍", "Lupa: kursorun ətrafını böyüt (yenidən basın: bağla). + / − — böyütmə dərəcəsi", "#93C5FD", Gate("Lupa", C.ToggleMagnifier));
            Add(_toggles["magnifier"]);
            Add(Btn("⏱️", "Taymer / saniyəölçən", "#93C5FD", Gate("Taymer", C.ToggleTimer)));
            Add(_btnRec);
            _pauseGlyph = new TextBlock { Text = "⏸", FontFamily = IconFont, FontSize = 14, Foreground = Res.Hex("#FACC15") };
            _btnPause = Btn(_pauseGlyph, "Qeydi müvəqqəti saxla / davam et", C.TogglePause);
            _btnPause.Visibility = Visibility.Collapsed;
            Add(_btnPause);

            Button saveBtn = null; saveBtn = Btn("💾", "Saxla / aç", "#4ADE80", () => ShowSaveMenu(saveBtn)); Add(saveBtn);
            Sep();
            Add(Btn("🔁", "Paneli üfüqi / şaquli et", "#A5B4FC", ToggleOrientation));
            Add(Btn("🧰", "Panel ayarları: düymələri göstər / gizlət və yerini dəyiş", "#A5B4FC", ShowPanelSettings));
            Button setBtn = null; setBtn = Btn("⚙️", "Ayarlar və kömək", "#CBD5E1", () => ShowSettingsMenu(setBtn)); Add(setBtn);
            ApplyToolbarLayout();
            UpdateEraserGlyph();
            SetupToolbarDrag();
        }

        // ---- Panel ayarları: düymələrin yeri və göstər/gizlət
        private IEnumerable<Button> ToolButtons() => _main.Children.OfType<Button>();

        // ---- Alətləri birbaşa paneldə tutub sürüşdürmək (Android-dəki kimi)
        private void SetupToolbarDrag()
        {
            _main.PreviewMouseLeftButtonDown += (s, e) =>
            {
                if (!_dragEdit) return;
                _dragBtn = FindToolButton(e.OriginalSource as DependencyObject);
                if (_dragBtn != null) { _main.CaptureMouse(); e.Handled = true; }
            };
            _main.PreviewMouseMove += (s, e) =>
            {
                if (!_dragEdit || _dragBtn == null || e.LeftButton != System.Windows.Input.MouseButtonState.Pressed) return;
                var pos = e.GetPosition(_main);
                var target = ToolButtonAt(pos);
                if (target != null && target != _dragBtn)
                {
                    bool vertical = C.Settings.ToolbarVertical;
                    Point tp; try { tp = target.TransformToAncestor(_main).Transform(new Point(0, 0)); } catch { return; }
                    bool after = vertical ? pos.Y > tp.Y + target.ActualHeight / 2 : pos.X > tp.X + target.ActualWidth / 2;
                    _main.Children.Remove(_dragBtn);
                    int ti = _main.Children.IndexOf(target);
                    _main.Children.Insert(after ? ti + 1 : ti, _dragBtn);
                }
                e.Handled = true;
            };
            _main.PreviewMouseLeftButtonUp += (s, e) =>
            {
                if (!_dragEdit) return;
                if (_dragBtn != null) { _main.ReleaseMouseCapture(); _dragBtn = null; }
                e.Handled = true;
            };
        }

        private Button FindToolButton(DependencyObject d)
        {
            while (d != null)
            {
                if (d is Button b && _main.Children.Contains(b)) return b;
                d = System.Windows.Media.VisualTreeHelper.GetParent(d);
            }
            return null;
        }
        private Button ToolButtonAt(Point pos)
        {
            foreach (var b in ToolButtons())
            {
                if (b.Visibility != Visibility.Visible) continue;
                Point p; try { p = b.TransformToAncestor(_main).Transform(new Point(0, 0)); } catch { continue; }
                if (pos.X >= p.X && pos.X <= p.X + b.ActualWidth && pos.Y >= p.Y && pos.Y <= p.Y + b.ActualHeight) return b;
            }
            return null;
        }
        private void SaveToolbarOrder()
        {
            C.Settings.ToolbarOrder = ToolButtons().Where(b => b.Tag is string).Select(b => (string)b.Tag).ToList();
            C.Settings.Save();
        }
        private void SetToolbarEdit(bool on)
        {
            _dragEdit = on;
            foreach (var b in ToolButtons()) b.Cursor = on ? System.Windows.Input.Cursors.SizeAll : System.Windows.Input.Cursors.Hand;
            _main.Background = on ? new SolidColorBrush(Color.FromArgb(40, 120, 160, 255)) : Brushes.Transparent;
            if (on) ShowDragDone();
            else { _dragDoneWin?.Close(); _dragDoneWin = null; SaveToolbarOrder(); ApplyToolbarLayout(); }
        }
        private void ShowDragDone()
        {
            var btn = new Button { Content = "🔒 " + Lang.T("Sürüşdürməni bitir"), Padding = new Thickness(18, 10, 18, 10), FontSize = 15, FontWeight = FontWeights.Bold, Foreground = Brushes.White, Background = Res.Hex("#2563EB"), BorderThickness = new Thickness(0), Cursor = System.Windows.Input.Cursors.Hand, Focusable = false };
            btn.Click += (s, e) => SetToolbarEdit(false);
            _dragDoneWin = new Window
            {
                WindowStyle = WindowStyle.None, AllowsTransparency = true, Background = Brushes.Transparent, ResizeMode = ResizeMode.NoResize,
                ShowInTaskbar = false, Topmost = true, SizeToContent = SizeToContent.WidthAndHeight, WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Content = new Border { CornerRadius = new CornerRadius(16), Background = Res.Hex("#2563EB"), Child = btn, Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 14, ShadowDepth = 2, Opacity = 0.5 } }
            };
            _dragDoneWin.SourceInitialized += (s, e) => Native.MakeToolWindow(_dragDoneWin, true);
            try { _dragDoneWin.Show(); } catch (Exception ex) { Log.Error("DragDone", ex); }
        }
        public void ApplyToolbarLayout()
        {
            try
            {
                var hidden = new HashSet<string>(C.Settings.ToolbarHidden ?? new List<string>());
                hidden.Remove("Ayarlar və kömək");   // ⚙ düyməsi həmişə görünür (yoxsa panel ayarlarına çıxış itər)
                foreach (var b in ToolButtons().ToList())
                    if (b.Tag is string k) b.Visibility = hidden.Contains(k) ? Visibility.Collapsed : Visibility.Visible;
                var order = C.Settings.ToolbarOrder ?? new List<string>();
                if (order.Count > 0)
                {
                    foreach (var sep in _separators) sep.Visibility = Visibility.Collapsed;
                    var map = new Dictionary<string, Button>();
                    foreach (var b in ToolButtons()) if (b.Tag is string tk) map[tk] = b;   // təkrar açarda sonuncu qalır
                    var seq = order.Where(map.ContainsKey).ToList();
                    seq.AddRange(map.Keys.Where(k => !order.Contains(k)));
                    foreach (var k in seq) { var b = map[k]; _main.Children.Remove(b); _main.Children.Add(b); }
                }
                else foreach (var sep in _separators) sep.Visibility = Visibility.Visible;
                UpdateMaxSize();
            }
            catch (Exception ex) { Log.Error("ApplyToolbarLayout", ex); }
        }

        private void ShowPanelSettings()
        {
            SolidColorBrush Hex(string h) => new SolidColorBrush((Color)ColorConverter.ConvertFromString(h));
            var win = new Window
            {
                Title = Lang.T("Panel ayarları"), Width = 430, SizeToContent = SizeToContent.Height, ResizeMode = ResizeMode.NoResize,
                WindowStartupLocation = WindowStartupLocation.CenterScreen, Background = Hex("#1E1E1E"), Foreground = Brushes.White,
                Owner = Application.Current?.Windows.OfType<Window>().FirstOrDefault(w => w.IsActive)
            };
            var outer = new StackPanel { Margin = new Thickness(16) };
            outer.Children.Add(new TextBlock { Text = "🧰 " + Lang.T("Panel ayarları"), FontSize = 17, FontWeight = FontWeights.Bold, Margin = new Thickness(0, 0, 0, 4) });
            outer.Children.Add(new TextBlock { Text = Lang.T("👁 ilə gizlədin / göstərin, ↑ ↓ ilə yerini dəyişin."), Foreground = Hex("#AAAAAA"), TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 8) });
            var dragBtn = new Button { Content = "✋ " + Lang.T("Sürüşdürmə rejimi (düymələri panelə tutub sürüşdür)"), Padding = new Thickness(10, 6, 10, 6), HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, 0, 0, 10), Foreground = Brushes.White, Background = Hex("#2563EB"), BorderThickness = new Thickness(0), FontWeight = FontWeights.SemiBold };
            dragBtn.Click += (o, e) => { win.Close(); SetToolbarEdit(true); };
            outer.Children.Add(dragBtn);
            var list = new StackPanel();
            outer.Children.Add(new ScrollViewer { Content = list, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, MaxHeight = 420 });

            void Rebuild()
            {
                list.Children.Clear();
                var hidden = new HashSet<string>(C.Settings.ToolbarHidden ?? new List<string>());
                var btns = ToolButtons().Where(b => b.Tag is string).ToList();
                for (int i = 0; i < btns.Count; i++)
                {
                    var b = btns[i]; string key = (string)b.Tag; int idx = i;
                    var rowP = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 1, 0, 1) };
                    Button mini(string t, Action a, bool enabled = true) { var x = new Button { Content = t, Width = 30, Height = 28, Margin = new Thickness(1), IsEnabled = enabled, Foreground = Brushes.White, Background = Hex("#2D2D30") }; x.Click += (o, e) => a(); return x; }
                    void Move(int d)
                    {
                        var keys = ToolButtons().Where(x => x.Tag is string).Select(x => (string)x.Tag).ToList();
                        int j = idx + d; if (j < 0 || j >= keys.Count) return;
                        (keys[idx], keys[j]) = (keys[j], keys[idx]);
                        C.Settings.ToolbarOrder = keys; C.Settings.Save(); ApplyToolbarLayout(); Rebuild();
                    }
                    rowP.Children.Add(mini("↑", () => Move(-1), i > 0));
                    rowP.Children.Add(mini("↓", () => Move(1), i < btns.Count - 1));
                    string glyph = b.Content is TextBlock tb ? tb.Text : "•";
                    rowP.Children.Add(new TextBlock { Text = glyph + "  " + Lang.T(key).Split('(')[0].Split('—')[0].Trim(), Foreground = Brushes.White, Width = 250, VerticalAlignment = VerticalAlignment.Center, TextTrimming = TextTrimming.CharacterEllipsis });
                    bool locked = key == "Ayarlar və kömək";   // ⚙ düyməsi gizlədilə bilməz
                    rowP.Children.Add(mini(locked ? "🔒" : (hidden.Contains(key) ? "🚫" : "👁"), () =>
                    {
                        var h = new HashSet<string>(C.Settings.ToolbarHidden ?? new List<string>());
                        if (!h.Remove(key)) h.Add(key);
                        C.Settings.ToolbarHidden = h.ToList(); C.Settings.Save(); ApplyToolbarLayout(); Rebuild();
                    }, !locked));
                    list.Children.Add(rowP);
                }
            }
            Rebuild();
            var reset = new Button { Content = "↺ " + Lang.T("İlkinə qaytar"), Padding = new Thickness(10, 5, 10, 5), HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, 10, 0, 0), Foreground = Brushes.White, Background = Hex("#2D2D30") };
            reset.Click += (o, e) => { C.Settings.ToolbarOrder = new List<string>(); C.Settings.ToolbarHidden = new List<string>(); C.Settings.Save(); ApplyToolbarLayout(); Rebuild(); };
            outer.Children.Add(reset);
            win.Content = outer;
            try { win.ShowDialog(); } catch (Exception ex) { Log.Error("PanelSettings", ex); }
        }

        private void AddTool(Tool t, string glyph, string tip, string fg)
        {
            var b = Btn(glyph, tip, fg, () =>
            {
                // Qələm artıq seçilibsə: fırça / rəng panelini aç
                if (t == Tool.Pen && B.Tool == Tool.Pen && !C.DesktopMode) { OpenColorPanel(); return; }
                // Mətn və qeyd sınaqdan sonra lisenziya istəyir
                if ((t == Tool.Text || t == Tool.Note) && !License.Allowed) { License.ShowPanel(Lang.T("Mətn və qeydlər")); return; }
                C.SetTool(t);
            });
            _toolBtns[t] = b;
            Add(b);
        }

        // Lisenziya: sınaq/lisenziya varsa a() işləyir, yoxsa lisenziya paneli açılır
        private static Action Gate(string label, Action a) => () => { if (License.Allowed) a(); else License.ShowPanel(label); };

        private void UpdateEraserGlyph() { if (_eraserGlyph != null) _eraserGlyph.Text = C.Settings.EraseMode == 1 ? "🧽" : "🧹"; }

        private void ShowEraserMenu(UIElement anchor)
        {
            var s = C.Settings;
            var slider = new Slider { Minimum = 8, Maximum = 120, Value = Math.Max(8, s.EraserSize), Width = 170, VerticalAlignment = VerticalAlignment.Center };
            var val = new TextBlock { Text = ((int)s.EraserSize).ToString(), Foreground = Brushes.White, MinWidth = 30, VerticalAlignment = VerticalAlignment.Center, TextAlignment = TextAlignment.Right };
            slider.ValueChanged += (o, e) => { s.EraserSize = Math.Round(e.NewValue); val.Text = ((int)s.EraserSize).ToString(); s.Save(); B.SetEraser(s.EraserSize, s.EraseMode == 1); };
            var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(6, 2, 6, 2) };
            row.Children.Add(new TextBlock { Text = Lang.T("Ölçü") + "  ", Foreground = Brushes.White, VerticalAlignment = VerticalAlignment.Center });
            row.Children.Add(slider);
            row.Children.Add(val);
            var sizeItem = new MenuItem { Header = row, StaysOpenOnClick = true };
            void SetMode(int m) { s.EraseMode = m; s.Save(); B.SetEraser(s.EraserSize, m == 1); UpdateEraserGlyph(); }
            var mPoint = Item("🧹  " + "Nöqtəvi (toxunduğun yeri silir)", () => SetMode(0), s.EraseMode == 0);
            var mWhole = Item("🧽  " + "Bütöv xətt (toxunduğun xətti tam silir)", () => SetMode(1), s.EraseMode == 1);
            ShowMenu(anchor, new object[] { sizeItem, new Separator(), mPoint, mWhole });
        }

        // ------------------------------------------------------------------
        // Menyular
        // ------------------------------------------------------------------
        private PlacementMode MenuPlacement => C.Settings.ToolbarVertical ? PlacementMode.Right : PlacementMode.Bottom;

        private void ShowMenu(UIElement anchor, IEnumerable<object> items)
        {
            var cm = new ContextMenu { PlacementTarget = anchor, Placement = MenuPlacement, FontSize = 13 };
            foreach (var i in items) cm.Items.Add(i);
            cm.IsOpen = true;
        }

        private static MenuItem Item(string header, Action a, bool? isChecked = null, string gesture = null)
        {
            var mi = new MenuItem { Header = Lang.T(header), InputGestureText = gesture ?? "" };
            if (isChecked.HasValue) { mi.IsCheckable = true; mi.IsChecked = isChecked.Value; }
            mi.Click += (s, e) =>
            {
                try { a(); } catch (Exception ex) { Log.Error("Menu", ex); }
            };
            return mi;
        }

        private void ShowShapesMenu()
        {
            var items = new List<object> { new MenuItem { Header = Lang.T("2D fiqurlar"), IsEnabled = false, FontWeight = FontWeights.Bold } };
            items.AddRange(ShapeElement.Kinds2D.Select(k => (object)Item("   " + Lang.T(k), () => C.SetTool(Tool.Shape, k), B.PendingShape == k)));
            items.Add(new Separator());
            items.Add(new MenuItem { Header = Lang.T("3D fiqurlar"), IsEnabled = false, FontWeight = FontWeights.Bold });
            items.AddRange(ShapeElement.Kinds3D.Select(k => (object)Item("   " + Lang.T(k), () => C.SetTool(Tool.Shape, k), B.PendingShape == k)));
            items.Add(new Separator());
            items.Add(new Separator());
            items.Add(Item("📈  Funksiya qrafiki  y = f(x) ...", C.InsertGraph));
            items.Add(Item("🔳  QR kod ...", C.InsertQr));
            items.Add(new Separator());
            items.Add(new MenuItem { Header = "📚 " + Lang.T("Fən ikonları"), IsEnabled = false, FontWeight = FontWeights.Bold });
            foreach (var (key, label) in Icons.Subjects)
            {
                if (!Icons.Lib.TryGetValue(key, out var list) || list.Length == 0) continue;
                var sub = new MenuItem { Header = "   " + Lang.T(label) };
                foreach (var ic in list)
                {
                    var id = ic.Id;
                    sub.Items.Add(Item(Lang.T(ic.Name), () => C.SetTool(Tool.Shape, "İkon", id), B.PendingShape == "İkon" && B.PendingIcon == id));
                }
                items.Add(sub);
            }
            items.Add(new Separator());
            items.Add(new MenuItem { Header = Lang.T("İpucu: Shift ilə dartın — bərabər tərəfli"), IsEnabled = false });
            ShowMenu(_btnShapes, items);
        }

        private void ShowBackgroundMenu(UIElement anchor)
        {
            var bg = B.Cur.Bg;
            var s = C.Settings;
            var items = new List<object>
            {
                Item("🪟  Şəffaf (ekranın üstündə yaz)", () => C.SetBackground(BgMode.Transparent), bg == BgMode.Transparent),
                Item("⬜  Ağ lövhə", () => C.SetBackground(BgMode.White), bg == BgMode.White),
                Item("⬛  Qara lövhə", () => C.SetBackground(BgMode.Black), bg == BgMode.Black),
                Item("🟩  Yaşıl (təbaşir) lövhə", () => C.SetBackground(BgMode.Chalk), bg == BgMode.Chalk),
                Item("▦  Dama (riyaziyyat)", () => C.SetBackground(BgMode.Grid), bg == BgMode.Grid),
                Item("☰  Xətli dəftər", () => C.SetBackground(BgMode.Lined), bg == BgMode.Lined),
                Item("⠿  Nöqtəli", () => C.SetBackground(BgMode.Dots), bg == BgMode.Dots),
                new Separator(),
                Item("📐  Millimetrik kağız (mühəndis, memar)", () => C.SetBackground(BgMode.Mm), bg == BgMode.Mm),
                Item("🔷  İzometrik şəbəkə (3D eskiz)", () => C.SetBackground(BgMode.Iso), bg == BgMode.Iso),
                Item("🎼  Nota xətləri (musiqi)", () => C.SetBackground(BgMode.Staff), bg == BgMode.Staff),
                Item("✍️  Xəttatlıq dəftəri (ibtidai sinif)", () => C.SetBackground(BgMode.Hand), bg == BgMode.Hand),
                new Separator(),
            };

            // Dama / xətt ölçüsü
            var slider = new Slider { Minimum = 40, Maximum = 300, Value = Math.Max(40, s.BgScale * 100), Width = 170, VerticalAlignment = VerticalAlignment.Center };
            var val = new TextBlock { Text = (int)(s.BgScale * 100) + "%", Foreground = Brushes.White, MinWidth = 40, VerticalAlignment = VerticalAlignment.Center, TextAlignment = TextAlignment.Right };
            slider.ValueChanged += (o, e) => { s.BgScale = Math.Max(0.4, e.NewValue / 100); val.Text = (int)(s.BgScale * 100) + "%"; s.Save(); B.BgScale = s.BgScale; B.RefreshBackground(); };
            var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(6, 2, 6, 2) };
            row.Children.Add(new TextBlock { Text = Lang.T("Dama / xətt ölçüsü") + "  ", Foreground = Brushes.White, VerticalAlignment = VerticalAlignment.Center });
            row.Children.Add(slider);
            row.Children.Add(val);
            items.Add(new MenuItem { Header = row, StaysOpenOnClick = true });

            // Fon rəngi
            void SetBg(string hex) { s.BgColor = hex; s.Save(); try { B.BgColor = string.IsNullOrEmpty(hex) ? (Color?)null : (Color)ColorConverter.ConvertFromString(hex); } catch { B.BgColor = null; } B.RefreshBackground(); }
            var colorItem = new MenuItem { Header = Lang.T("Fon rəngi") + (string.IsNullOrEmpty(s.BgColor) ? "" : "  ●") };
            colorItem.Items.Add(Item("⟲  İlkin rəng", () => SetBg("")));
            foreach (var (hex, name) in new[] { ("#FFFFFF", "Ağ"), ("#1E3A2F", "Yaşıl"), ("#0B2027", "Tünd mavi"), ("#1C1C1E", "Qara"), ("#FFF8E7", "Krem"), ("#E8F0FE", "Açıq mavi"), ("#2B2135", "Bənövşəyi") })
            {
                var mi = new MenuItem { Header = Lang.T(name) };
                try { mi.Icon = new Border { Width = 15, Height = 15, CornerRadius = new CornerRadius(3), Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex)) }; } catch { }
                string h = hex; mi.Click += (o, e) => SetBg(h);
                if (string.Equals(s.BgColor, hex, StringComparison.OrdinalIgnoreCase)) mi.Header = "✔  " + mi.Header;
                colorItem.Items.Add(mi);
            }
            items.Add(colorItem);

            ShowMenu(anchor, items);
        }

        private void ShowPageMenu()
        {
            ShowMenu(_btnPage, new object[]
            {
                Item("➕  Yeni səhifə", () => C.AddPage()),
                Item("🗑  Bu səhifəni sil", () => C.DeletePage()),
                new Separator(),
                new MenuItem { Header = Lang.T($"Səhifə {B.Index + 1} / {B.Pages.Count}"), IsEnabled = false }
            });
        }

        private void ShowSaveMenu(UIElement anchor)
        {
            ShowMenu(anchor, new object[]
            {
                Item("🖼  Səhifəni şəkil kimi saxla (PNG / JPG)", C.SavePng, null, "Ctrl+S"),
                Item("📄  Bütün səhifələri PDF kimi saxla", C.SavePdf, null, "Ctrl+P"),
                Item("📚  Bütün səhifələri ayrı şəkillər (PNG)", C.SaveAllPng),
                Item("📋  Səhifəni buferə kopyala (Word, WhatsApp üçün)", C.CopyPageToClipboard, null, "Ctrl+Shift+C"),
                new Separator(),
                Item("💼  Layihəni saxla (.pensync — telefonda da açılır)", C.SaveProject, null, "Ctrl+Shift+S"),
                Item("📂  Layihəni aç", C.OpenProject, null, "Ctrl+O"),
                Item("📄  PDF / PowerPoint aç (hər səhifə ayrıca lövhə)", C.ImportDocument),
                Item("⏮  Son lövhəni bərpa et", C.RestoreLastBoard),
                new Separator(),
                Item("📁  Video qeydlər qovluğunu aç", C.OpenRecordFolder),
            });
        }

        /// <summary>Ölçü (qalınlıq) göstəricisini göstərir/gizlədir və sol/sağ mövqeyini tətbiq edir.</summary>
        private void PlaceThickGroup()
        {
            if (_thickGroup == null) return;
            _thickGroup.Visibility = C.Settings.ShowThickness ? Visibility.Visible : Visibility.Collapsed;
            if (_main.Children.Contains(_thickGroup)) _main.Children.Remove(_thickGroup);
            if (C.Settings.ThicknessAtEnd) _main.Children.Add(_thickGroup);
            else _main.Children.Insert(Math.Min(_thickStartIndex, _main.Children.Count), _thickGroup);
        }

        /// <summary>Ölçü göstəricisinə sağ klikdə sürətli menyu: köçür / gizlət.</summary>
        private void ShowThicknessMenu(UIElement anchor)
        {
            var s = C.Settings;
            ShowMenu(anchor, new object[]
            {
                Item(s.ThicknessAtEnd ? "⬅  Əvvələ keçir" : "➡  Panelin sonuna keçir", () => { s.ThicknessAtEnd = !s.ThicknessAtEnd; s.Save(); PlaceThickGroup(); }),
                Item("🙈  Ölçü göstəricisini gizlət", () => { s.ShowThickness = false; s.Save(); PlaceThickGroup(); }),
            });
        }

        private void ShowSettingsMenu(UIElement anchor)
        {
            var s = C.Settings;
            ShowMenu(anchor, new object[]
            {
                Item("📐  Fiqurlarda bucaqları göstər", () => C.SetShowAngles(!s.ShowAngles), s.ShowAngles),
                Item("📏  Qələmi saxla → düz xətt (15°-yə yapışır)", () => { s.HoldToLine = !s.HoldToLine; s.Save(); B.HoldToLine = s.HoldToLine; }, s.HoldToLine),
                Item("🔷  Fiqur tanıma (əl ilə çəkiləni düzəlt)", () => { s.Recognize = !s.Recognize; s.Save(); B.Recognize = s.Recognize; }, s.Recognize),
                Item("▦  Şəbəkəyə yapışdır (dama / millimetrik fonda)", () => { s.GridSnap = !s.GridSnap; s.Save(); B.GridSnapEnabled = s.GridSnap; }, s.GridSnap),
                Item("📏  Xətti xətkeşə yapışdır", () => { s.RulerSnap = !s.RulerSnap; s.Save(); }, s.RulerSnap),
                Item("🖊  Yalnız qələm (barmaq çəkməsin)", () => { s.PenOnly = !s.PenOnly; B.PenOnly = s.PenOnly; s.Save(); }, s.PenOnly),
                Item("🔍  Böyük düymələr (əlçatanlıq)", () => { s.LargeButtons = !s.LargeButtons; s.Save(); ApplyScale(); }, s.LargeButtons),
                Item("🔄  Paneli şaquli et", () => { s.ToolbarVertical = !s.ToolbarVertical; s.Save(); ApplyOrientation(); }, s.ToolbarVertical),
                Item("🔢  Ölçü göstəricisi görünsün", () => { s.ShowThickness = !s.ShowThickness; s.Save(); PlaceThickGroup(); }, s.ShowThickness),
                Item("↔  Ölçü göstəricisi panelin sonunda", () => { s.ThicknessAtEnd = !s.ThicknessAtEnd; s.Save(); PlaceThickGroup(); }, s.ThicknessAtEnd),
                new Separator(),
                Item("🎙  Videoda mikrofon səsi", () => { s.RecordMicrophone = !s.RecordMicrophone; s.Save(); }, s.RecordMicrophone),
                Item("🎯  Videoda kursoru vurğula", () => { s.RecordCursor = !s.RecordCursor; s.Save(); }, s.RecordCursor),
                Item("🙈  Alətlər paneli videoda görünməsin", () => { s.HideToolbarInRecording = !s.HideToolbarInRecording; s.Save(); C.ApplyCaptureExclusion(); }, s.HideToolbarInRecording),
                new Separator(),
                Item("🌐  Əl yazısını internetlə tanı (Google)", () => { s.OnlineHandwriting = !s.OnlineHandwriting; s.Save(); }, s.OnlineHandwriting),
                Item("💾  Çıxanda lövhəni avtomatik saxla", () => { s.AutoSaveBoard = !s.AutoSaveBoard; s.Save(); }, s.AutoSaveBoard),
                Item("🪟  Başqa proqram aktiv olanda arxaya keç (qayçı və s. üçün)", () => { s.YieldToOtherApps = !s.YieldToOtherApps; s.Save(); C.ApplyYieldSetting(); }, s.YieldToOtherApps),
                Item("🚀  Windows ilə birlikdə açılsın", () => Settings.StartWithWindows = !Settings.StartWithWindows, Settings.StartWithWindows),
                new Separator(),
                Item("📽  Proyektor rejimi (ikinci ekranda yalnız lövhə)", C.ToggleProjector, C.ProjectorOn),
                new Separator(),
                LangMenu(),
                Item("🧰  Panel ayarları", ShowPanelSettings),
                Item("🔑  Lisenziya", () => License.ShowPanel(null)),
                Item("🔄  Yeniləməni yoxla", () => _ = C.CheckUpdateAsync(true)),
                Item("💬  Rəy bildir", C.SendFeedback),
                Item("❓  Kömək və qısa yollar", C.ShowHelp, null, "F1"),
                new MenuItem { Header = $"PenSync v{AppInfo.Version}", IsEnabled = false },
            });
        }

        // ------------------------------------------------------------------
        // Rəng palitrası
        // ------------------------------------------------------------------
        private ColorPanel _colorPanel;

        private void BuildColorPopup()
        {
            _colorPanel = new ColorPanel(C);
            _colorPopup = new Popup
            {
                AllowsTransparency = true,
                // Açıq qalır; lövhəyə ilk toxunuş həm paneli bağlayır, həm də yazır (klik "udulmur")
                StaysOpen = true,
                PlacementTarget = _btnColor,
                Child = _colorPanel
            };
        }

        public void OpenColorPanel()
        {
            _colorPopup.Placement = MenuPlacement;
            _colorPopup.IsOpen = true;
            _colorPanel.Sync();
        }

        public void CloseColorPanel() { if (_colorPopup != null && _colorPopup.IsOpen) _colorPopup.IsOpen = false; }

        public void SetToggle(string key, bool on)
        {
            if (_toggles.TryGetValue(key, out var b)) b.Background = on ? Res.Hex("#007ACC") : Res.Hex("#2D2D30");
        }
        private readonly Dictionary<string, Button> _toggles = new Dictionary<string, Button>();

        public void SyncColorPanel() { if (_colorPopup.IsOpen) _colorPanel.Sync(); }

        // ------------------------------------------------------------------
        // 2 rəng işarəsi (qələm + fon) — yaxınlaşanda açılan 6 dəyişdirilə bilən rəng
        // ------------------------------------------------------------------
        private static readonly string[] DefaultQuick = { "#FF3B30", "#FF9500", "#FFCC00", "#34C759", "#007AFF", "#5856D6" };
        private static readonly string[] DefaultBgQuick = { "#FFFFFF", "#111111", "#0B2545", "#0B3D2E", "#3A2E12", "#1E1E1E" };

        private static string ColorToHex(Color c) => $"#{c.R:X2}{c.G:X2}{c.B:X2}";
        private static SolidColorBrush HexBrushSafe(string h)
        {
            try { return new SolidColorBrush((Color)ColorConverter.ConvertFromString(h)); }
            catch { return new SolidColorBrush(Colors.Gray); }
        }

        private List<string> QuickSlots(bool pen)
        {
            var def = pen ? DefaultQuick : DefaultBgQuick;
            var q = (pen ? C.Settings.QuickColors : C.Settings.BgQuickColors) ?? new List<string>();
            while (q.Count < 6) q.Add(def[q.Count]);
            if (q.Count > 6) q = q.GetRange(0, 6);
            if (pen) C.Settings.QuickColors = q; else C.Settings.BgQuickColors = q;
            return q;
        }

        private string CurBgHex()
        {
            var h = C.Settings.BgColor;
            if (string.IsNullOrEmpty(h)) return "";
            try { return ColorToHex((Color)ColorConverter.ConvertFromString(h)); } catch { return ""; }
        }
        private SolidColorBrush BgDotBrush()
        {
            var h = CurBgHex();
            return string.IsNullOrEmpty(h) ? new SolidColorBrush(Colors.White) : HexBrushSafe(h);
        }

        private void ApplyBg(string hex)
        {
            C.Settings.BgColor = hex ?? "";
            C.Settings.Save();
            try { B.BgColor = string.IsNullOrEmpty(hex) ? (Color?)null : (Color)ColorConverter.ConvertFromString(hex); }
            catch { B.BgColor = null; }
            B.RefreshBackground();
            if (_bgDot != null) _bgDot.Background = BgDotBrush();
            BuildBgFly();
        }

        // ---- Flyout qurulması
        private void BuildColorFlyouts()
        {
            _penFly = MakeFlyPopup(_btnColor, out _penFlyWrap);
            _bgFly = MakeFlyPopup(_btnBg, out _bgFlyWrap);
            HookFlyHover(_btnColor, _penFly);
            HookFlyHover(_btnBg, _bgFly);
            BuildPenFly();
            BuildBgFly();
        }

        private Popup MakeFlyPopup(UIElement anchor, out WrapPanel wrap)
        {
            wrap = new WrapPanel { Width = 132 };
            var border = new Border
            {
                Background = Res.Hex("#1E1E1E"),
                CornerRadius = new CornerRadius(12),
                BorderBrush = new SolidColorBrush(Color.FromArgb(46, 255, 255, 255)),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(9),
                Child = wrap,
                Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 16, ShadowDepth = 2, Opacity = 0.5 }
            };
            var pop = new Popup { PlacementTarget = anchor, Placement = MenuPlacement, StaysOpen = false, AllowsTransparency = true, Child = border };
            border.MouseEnter += (s, e) => CancelFlyClose();
            border.MouseLeave += (s, e) => ScheduleFlyClose();
            return pop;
        }

        private void HookFlyHover(Button btn, Popup pop)
        {
            btn.MouseEnter += (s, e) => { CancelFlyClose(); OpenFly(pop); };
            btn.MouseLeave += (s, e) => ScheduleFlyClose();
        }

        private void CancelFlyClose() => _flyTimer?.Stop();
        private void ScheduleFlyClose()
        {
            if (_flyTimer == null)
            {
                _flyTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMilliseconds(220) };
                _flyTimer.Tick += (s, e) => { _flyTimer.Stop(); CloseFlys(); };
            }
            _flyTimer.Stop();
            _flyTimer.Start();
        }
        private void CloseFlys() { if (_penFly != null) _penFly.IsOpen = false; if (_bgFly != null) _bgFly.IsOpen = false; }
        private void OpenFly(Popup pop)
        {
            if (_colorPopup != null) _colorPopup.IsOpen = false;
            CloseFlys();
            if (pop != null) pop.IsOpen = true;
        }
        private void ToggleFly(bool pen)
        {
            var pop = pen ? _penFly : _bgFly;
            if (pop != null && pop.IsOpen) pop.IsOpen = false; else OpenFly(pop);
        }

        private Button FlySwatch(bool pen, int slot, string hex, bool active, Action onPick)
        {
            var dot = new Border
            {
                Width = 28, Height = 28, CornerRadius = new CornerRadius(14),
                Background = HexBrushSafe(hex),
                BorderBrush = active ? Res.Hex("#38BDF8") : Brushes.White,
                BorderThickness = new Thickness(active ? 3 : 2)
            };
            var b = new Button { Style = _btnStyle, Content = dot, Margin = new Thickness(3), ToolTip = hex + "  —  " + Lang.T("sağ klik: rəngi dəyiş") };
            b.Click += (s, e) => { try { onPick(); } catch (Exception ex) { Log.Error("Fly", ex); } };
            b.MouseRightButtonUp += (s, e) => { e.Handled = true; ShowSlotMenu(b, pen, slot); };
            return b;
        }

        private Button FlyFooter(string text, Action click)
        {
            var b = new Button
            {
                Content = text, Foreground = Brushes.White, Background = Brushes.Transparent,
                BorderBrush = new SolidColorBrush(Color.FromArgb(90, 255, 255, 255)), BorderThickness = new Thickness(1),
                Margin = new Thickness(3, 6, 3, 0), Padding = new Thickness(6, 4, 6, 4), FontSize = 12,
                Cursor = System.Windows.Input.Cursors.Hand, Width = 120
            };
            b.Click += (s, e) => { try { click(); } catch (Exception ex) { Log.Error("Fly", ex); } };
            return b;
        }

        private void BuildPenFly()
        {
            if (_penFlyWrap == null) return;
            _penFlyWrap.Children.Clear();
            var slots = QuickSlots(true);
            string cur = ColorToHex(B.Color);
            for (int i = 0; i < 6; i++)
            {
                string hex = slots[i];
                _penFlyWrap.Children.Add(FlySwatch(true, i, hex, string.Equals(hex, cur, StringComparison.OrdinalIgnoreCase), () =>
                {
                    C.SetColor((Color)ColorConverter.ConvertFromString(hex));
                    if (B.Tool != Tool.Select) C.SetTool(Tool.Pen);
                    CloseFlys(); Refresh();
                }));
            }
            _penFlyWrap.Children.Add(FlyFooter("🎨  " + Lang.T("Daha çox…"), () => { CloseFlys(); OpenColorPanel(); }));
        }

        private void BuildBgFly()
        {
            if (_bgFlyWrap == null) return;
            _bgFlyWrap.Children.Clear();
            var slots = QuickSlots(false);
            string cur = CurBgHex();
            for (int i = 0; i < 6; i++)
            {
                string hex = slots[i];
                _bgFlyWrap.Children.Add(FlySwatch(false, i, hex, string.Equals(hex, cur, StringComparison.OrdinalIgnoreCase), () => ApplyBg(hex)));
            }
            _bgFlyWrap.Children.Add(FlyFooter("⟲  " + Lang.T("İlkin fon"), () => ApplyBg(null)));
        }

        private void ShowSlotMenu(UIElement anchor, bool pen, int slot)
        {
            var items = new List<object>
            {
                new MenuItem { Header = Lang.T("Yuva") + " " + (slot + 1), IsEnabled = false, FontWeight = FontWeights.Bold },
                Item(pen ? "🎨  Cari qələm rəngini yaz" : "🎨  Cari fon rəngini yaz", () => SetSlot(pen, slot, pen ? ColorToHex(B.Color) : CurBgHex())),
                new Separator()
            };
            foreach (var hex in Palette)
            {
                var mi = Item(hex, () => SetSlot(pen, slot, hex));
                try { mi.Icon = new Border { Width = 15, Height = 15, CornerRadius = new CornerRadius(3), Background = HexBrushSafe(hex) }; } catch { }
                items.Add(mi);
            }
            items.Add(new Separator());
            items.Add(Item("⟲  İlkin rəngə qaytar", () => SetSlot(pen, slot, (pen ? DefaultQuick : DefaultBgQuick)[slot])));
            ShowMenu(anchor, items);
        }

        private void SetSlot(bool pen, int slot, string hex)
        {
            if (string.IsNullOrEmpty(hex)) hex = (pen ? DefaultQuick : DefaultBgQuick)[slot];
            var q = QuickSlots(pen);
            q[slot] = hex;
            if (pen) C.Settings.QuickColors = q; else C.Settings.BgQuickColors = q;
            C.Settings.Save();
            if (pen) BuildPenFly(); else BuildBgFly();
        }

        private void RefreshFlyActive()
        {
            UpdateWrapActive(_penFlyWrap, QuickSlots(true), ColorToHex(B.Color));
            UpdateWrapActive(_bgFlyWrap, QuickSlots(false), CurBgHex());
        }
        private void UpdateWrapActive(WrapPanel w, List<string> slots, string cur)
        {
            if (w == null) return;
            for (int i = 0; i < w.Children.Count && i < 6; i++)
                if (w.Children[i] is Button b && b.Content is Border dot)
                {
                    bool on = i < slots.Count && string.Equals(slots[i], cur, StringComparison.OrdinalIgnoreCase);
                    dot.BorderBrush = on ? Res.Hex("#38BDF8") : Brushes.White;
                    dot.BorderThickness = new Thickness(on ? 3 : 2);
                }
        }

        // ------------------------------------------------------------------
        // Fiqur ayarları paneli
        // ------------------------------------------------------------------
        private TextBlock _shapeTitle;
        private Slider _sW, _sH, _sD, _sR, _sK, _sT, _sFont;
        private TextBlock _vW, _vH, _vD, _vR, _vK, _vT, _vFont;
        private StackPanel _depthGroup, _rot3dGroup;
        private TextBlock _rot3dTxt;
        private CheckBox _fill;
        private Button _faceBtn, _marksBtn, _liquidBtn;
        private bool _loading;
        private StackPanel _extraGroup;
        private TextBlock _extraLabel;
        private TextBox _extraBox;

        private void ApplyExtra()
        {
            var sh = SelectedShape;
            if (sh == null || _loading) return;
            string v = _extraBox.Text.Trim();
            if (sh.Kind == "Funksiya qrafiki")
            {
                if (v == sh.Expr) return;
                try { MathExpr.Compile(v); } catch (Exception ex) { C.Toast("İfadədə xəta: " + ex.Message); return; }
                Shape(x => x.Expr = v, "expr");
            }
            else if (sh.Kind == "Saat siferblatı")
            {
                if (v == sh.Time) return;
                if (!System.Text.RegularExpressions.Regex.IsMatch(v, @"^\d{1,2}:\d{2}$")) { C.Toast("Format: SS:DD, məs. 3:45"); return; }
                Shape(x => x.Time = v, "time");
            }
        }

        private ShapeElement SelectedShape =>
            B.Tool == Tool.Select && B.Ink.GetSelectedStrokes().Count == 0 && B.Ink.GetSelectedElements().Count == 1
                ? B.Ink.GetSelectedElements()[0] as ShapeElement : null;

        private TextBox SelectedText =>
            B.Tool == Tool.Select && B.Ink.GetSelectedStrokes().Count == 0 && B.Ink.GetSelectedElements().Count == 1
                ? B.Ink.GetSelectedElements()[0] as TextBox : null;

        private StackPanel SliderGroup(string label, double min, double max, out Slider sl, out TextBlock val, Action<double> onChange, double width = 56)
        {
            var sp = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 1, 5, 1), VerticalAlignment = VerticalAlignment.Center };
            sp.Children.Add(new TextBlock { Text = Lang.T(label), Foreground = Brushes.White, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 3, 0), FontSize = 11 });
            var s = new Slider { Minimum = min, Maximum = max, Width = width, VerticalAlignment = VerticalAlignment.Center, IsSnapToTickEnabled = true, TickFrequency = 1, Focusable = false };
            var v = new TextBlock { Foreground = Res.Hex("#FFD700"), FontWeight = FontWeights.Bold, VerticalAlignment = VerticalAlignment.Center, MinWidth = 24, Margin = new Thickness(3, 0, 0, 0), FontSize = 11 };
            s.ValueChanged += (o, e) =>
            {
                v.Text = Math.Round(s.Value).ToString(CultureInfo.InvariantCulture);
                if (!_loading) onChange(Math.Round(s.Value));
            };
            sp.Children.Add(s); sp.Children.Add(v);
            sl = s; val = v;
            return sp;
        }

        private Border Panel(UIElement content) => new Border
        {
            Background = Res.Hex("#252526"),
            BorderBrush = Res.Hex("#007ACC"),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(6),
            Margin = new Thickness(0, 4, 0, 0),
            Padding = new Thickness(5, 3, 5, 3),
            Child = content,
            Visibility = Visibility.Collapsed,
            MaxWidth = 900
        };

        private void BuildShapePanel()
        {
            // MaxWidth: fiqur ayar pəncərəsi yığcam olsun, ekranda çox yer tutmasın
            var wrap = new WrapPanel { Orientation = Orientation.Horizontal, MaxWidth = 470 };
            _shapeTitle = new TextBlock { Foreground = Res.Hex("#4FC1FF"), FontWeight = FontWeights.Bold, FontSize = 12, Margin = new Thickness(0, 0, 6, 0), VerticalAlignment = VerticalAlignment.Center };
            wrap.Children.Add(_shapeTitle);
            // Ölçü lövhədə künclərdən dartılır; fırlatma fiqurun üstündəki ↻ tutacağı ilə əllə edilir.
            // (Eni/hünd./dönmə/əyilim sürgüləri gizlədildi — panel yığcam.)
            // Dərinlik sürgüsü gizlidir (sahə saxlanılır) — fiqur birbaşa tutacaqlarla idarə olunur
            _depthGroup = SliderGroup("Dərin.:", 5, 400, out _sD, out _vD, v => Shape(s => s.Depth = v, "d"), 48);
            // 3D fırlatma: 6 istiqamət (sola/sağa, yuxarı/aşağı, saat əqrəbi üzrə / əksinə), hər basış 15°
            _rot3dGroup = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 1, 5, 1) };
            _rot3dGroup.Children.Add(new TextBlock { Text = "3D:", Foreground = Brushes.White, FontSize = 11, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 2, 0) });
            void R3(string g, string tip, Action<ShapeElement> f, string key)
            {
                var b = Btn(new TextBlock { Text = g, Foreground = Brushes.White, FontSize = 13 }, tip, () => { Shape(f, key); UpdateRot3d(); });
                b.MinWidth = 26; b.Padding = new Thickness(3, 0, 3, 0);
                _rot3dGroup.Children.Add(b);
            }
            R3("⬅", "Sola fırlat (15°)", s => s.Yaw -= 15, "yaw");
            R3("➡", "Sağa fırlat (15°)", s => s.Yaw += 15, "yaw");
            R3("⬆", "Yuxarı fırlat (15°)", s => s.Pitch -= 15, "pitch");
            R3("⬇", "Aşağı fırlat (15°)", s => s.Pitch += 15, "pitch");
            R3("⟲", "Saat əqrəbinin əksinə (15°)", s => s.Rotate = Rot180(s.Rotate - 15), "r");
            R3("⟳", "Saat əqrəbi istiqamətində (15°)", s => s.Rotate = Rot180(s.Rotate + 15), "r");
            _rot3dTxt = new TextBlock { Foreground = Res.Hex("#9CDCFE"), FontSize = 10, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(3, 0, 0, 0), ToolTip = "Sola-sağa / yuxarı-aşağı / müstəvidə dönmə" };
            _rot3dGroup.Children.Add(_rot3dTxt);
            ShapeAdorner.Rotated += () => { if (_rot3dGroup.Visibility == Visibility.Visible) UpdateRot3d(); };
            wrap.Children.Add(_rot3dGroup);
            // Qalınlıq sürgüsü də gizlidir (sahə saxlanılır)
            SliderGroup("Qalınlıq:", 1, 30, out _sT, out _vT, v => Shape(s => s.Thickness = v, "t"), 44);
            // Gizli (sahələr saxlanılır): ölçü/dönmə/əyilim lövhədə tutacaqlarla
            SliderGroup("Eni:", 10, 1600, out _sW, out _vW, v => Shape(s => s.Width = v, "w"));
            SliderGroup("Hünd.:", 2, 1200, out _sH, out _vH, v => Shape(s => s.Height = v, "h"));
            SliderGroup("Dönmə ↻:", -180, 180, out _sR, out _vR, v => Shape(s => s.Rotate = v, "r"));
            SliderGroup("Əyilim ∠:", -60, 60, out _sK, out _vK, v => Shape(s => s.Skew = v, "k"), 48);
            _extraGroup = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 1, 5, 1) };
            _extraLabel = new TextBlock { Foreground = Brushes.White, FontSize = 11, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 3, 0) };
            _extraBox = new TextBox { MinWidth = 90, FontSize = 12, VerticalContentAlignment = VerticalAlignment.Center };
            _extraBox.KeyDown += (o, e) => { if (e.Key == Key.Enter) ApplyExtra(); };
            _extraBox.LostKeyboardFocus += (o, e) => ApplyExtra();
            _extraGroup.Children.Add(_extraLabel);
            _extraGroup.Children.Add(_extraBox);
            wrap.Children.Add(_extraGroup);
            _fill = new CheckBox { Content = "Dolğu", Foreground = Brushes.White, FontSize = 11, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 5, 0), Focusable = false };
            _fill.Click += (s, e) => Shape(sh => sh.Filled = _fill.IsChecked == true, "f");
            wrap.Children.Add(_fill);
            _faceBtn = Btn(new TextBlock { Text = "🎨 Üz", Foreground = Brushes.White }, "3D üzü rənglə: üzə toxun (cari qələm rəngi)", ToggleFaceMode);
            wrap.Children.Add(_faceBtn);
            _marksBtn = Btn(new TextBlock { Text = "📐 Xətt", Foreground = Brushes.White }, "Xətt əlavə et: radius, hündürlük, median, tənbölən, diaqonal", ShowMarksMenu);
            wrap.Children.Add(_marksBtn);
            _liquidBtn = Btn(new TextBlock { Text = "🧪 Maye", Foreground = Brushes.White }, "Maye: səviyyə və rəng", ShowLiquidMenu);
            wrap.Children.Add(_liquidBtn);
            wrap.Children.Add(Btn(new TextBlock { Text = "🔄 Çevir", Foreground = Brushes.White }, "Çevir (güzgü)", () => Shape(s => s.FlipX = !s.FlipX, "flip")));
            wrap.Children.Add(Btn(new TextBlock { Text = "0°", Foreground = Brushes.White }, "Dönmə və əyilimi sıfırla (3D fırlatma da)", () =>
            {
                Shape(s => { s.Rotate = 0; s.Skew = 0; s.Yaw = 0; s.Pitch = 0; }, "reset");
                LoadShapePanel();
            }));
            wrap.Children.Add(Btn(new TextBlock { Text = "⧉ Kopyala", Foreground = Brushes.White }, "Fiquru kopyala", C.DuplicateSelection));
            wrap.Children.Add(Btn(new TextBlock { Text = "🗑 Sil", FontFamily = IconFont, Foreground = Brushes.White }, "Sil (Delete)", () => B.DeleteSelection()));
            var ok = Btn(new TextBlock { Text = "✔ Hazır", Foreground = Brushes.White, FontWeight = FontWeights.Bold }, "Fiquru yerində saxla (Enter)", () => B.Ink.Select(new System.Windows.Ink.StrokeCollection()));
            ok.Background = Green;
            wrap.Children.Add(ok);
            _shapePanel = Panel(wrap);
            _outer.Children.Add(_shapePanel);
        }

        private void Shape(Action<ShapeElement> change, string what)
        {
            var sh = SelectedShape;
            if (sh == null) return;
            B.ChangeShape(sh, change, what);
            B.Ink.Select(new UIElement[] { sh }); // seçim çərçivəsi yeni ölçüyə uyğunlaşsın
        }

        private void LoadShapePanel()
        {
            var sh = SelectedShape;
            if (sh == null) return;
            _loading = true;
            _shapeTitle.Text = Lang.T(sh.Kind) + ":";
            _sW.Value = Math.Min(_sW.Maximum, sh.Width);
            _sH.Value = Math.Min(_sH.Maximum, sh.Height);
            _sD.Value = Math.Min(_sD.Maximum, sh.Depth);
            _sR.Value = sh.Rotate; _sK.Value = sh.Skew; _sT.Value = sh.Thickness;
            _fill.IsChecked = sh.Filled;
            _depthGroup.Visibility = sh.Is3D ? Visibility.Visible : Visibility.Collapsed;
            _faceBtn.Visibility = sh.Is3D ? Visibility.Visible : Visibility.Collapsed;
            _rot3dGroup.Visibility = sh.Is3D ? Visibility.Visible : Visibility.Collapsed;
            UpdateRot3d();
            _marksBtn.Visibility = ShapeElement.MarkOptions(sh.Kind).Length > 0 ? Visibility.Visible : Visibility.Collapsed;
            bool hasLiq = sh.Kind == "İkon" && sh.Icon != null && Icons.ById.TryGetValue(sh.Icon, out var licd) && licd.Liquid.Has;
            _liquidBtn.Visibility = hasLiq ? Visibility.Visible : Visibility.Collapsed;
            if (!sh.Is3D) B.FaceColorMode = false;
            UpdateFaceBtn();
            bool graph = sh.Kind == "Funksiya qrafiki", clock = sh.Kind == "Saat siferblatı";
            _extraGroup.Visibility = graph || clock ? Visibility.Visible : Visibility.Collapsed;
            _extraLabel.Text = graph ? "y =" : Lang.T("Vaxt:");
            if (!_extraBox.IsKeyboardFocused) _extraBox.Text = graph ? sh.Expr : sh.Time;
            _loading = false;
        }

        private static double Rot180(double a) { a %= 360; if (a > 180) a -= 360; if (a <= -180) a += 360; return a; }

        /// <summary>3D bucaqları panelda göstərir: ↔ sola-sağa, ↕ yuxarı-aşağı, ↻ müstəvidə.</summary>
        public void UpdateRot3d()
        {
            var sh = SelectedShape;
            if (_rot3dTxt == null || sh == null) return;
            _rot3dTxt.Text = $"↔{sh.Yaw:0}° ↕{sh.Pitch:0}° ↻{sh.Rotate:0}°";
        }

        private void UpdateFaceBtn()
        {
            if (_faceBtn != null) _faceBtn.Background = B.FaceColorMode ? Res.Hex("#007ACC") : null;
        }

        private void ToggleFaceMode()
        {
            var sh = SelectedShape;
            if (sh == null || !sh.Is3D) { B.FaceColorMode = false; UpdateFaceBtn(); return; }
            B.FaceColorMode = !B.FaceColorMode;
            UpdateFaceBtn();
            C.Toast(B.FaceColorMode ? "Üz rəngləmə: fiqurun üzünə toxun (rəng: cari qələm rəngi)" : "Üz rəngləmə bağlandı");
        }

        private void ShowMarksMenu()
        {
            var sh = SelectedShape;
            if (sh == null) return;
            var opts = ShapeElement.MarkOptions(sh.Kind);
            if (opts.Length == 0) return;
            var menu = new ContextMenu();
            foreach (var (id, label) in opts)
            {
                string capId = id;
                var mi = new MenuItem { Header = Lang.T(label), IsCheckable = true, IsChecked = sh.HasMark(capId) };
                mi.Click += (s, e) => Shape(x => x.ToggleMark(capId), "mark" + capId);
                menu.Items.Add(mi);
            }
            menu.PlacementTarget = _marksBtn;
            menu.IsOpen = true;
        }

        private static readonly (string Name, string Hex)[] LiquidColors =
        {
            ("Mavi", "#4FC3F7"), ("Firuzəyi", "#4DD0E1"), ("Yaşıl", "#81C784"), ("Açıq yaşıl", "#AED581"),
            ("Sarı", "#FFF176"), ("Narıncı", "#FFB74D"), ("Tünd narıncı", "#FF8A65"), ("Qırmızı", "#E57373"),
            ("Çəhrayı", "#F06292"), ("Bənövşəyi", "#BA68C8"), ("Lavanda", "#9575CD"), ("Boz", "#90A4AE")
        };

        private void ShowLiquidMenu()
        {
            var sh = SelectedShape;
            if (sh == null || sh.Icon == null || !Icons.ById.TryGetValue(sh.Icon, out var ic) || !ic.Liquid.Has) return;
            double curLvl = sh.LiqLevel ?? ic.Liquid.Level;
            string curC = sh.LiqColor ?? ic.Liquid.Color;
            var menu = new ContextMenu();
            menu.Items.Add(new MenuItem { Header = Lang.T("Maye səviyyəsi"), IsEnabled = false, FontWeight = FontWeights.Bold });
            foreach (var (lab, v) in new[] { ("Boş", 0.0), ("25%", 0.25), ("50%", 0.5), ("75%", 0.75), ("Dolu", 1.0) })
            {
                double vv = v;
                var mi = new MenuItem { Header = "   " + Lang.T(lab), IsChecked = Math.Abs(curLvl - vv) < 0.01 };
                mi.Click += (s, e) => Shape(x => x.LiqLevel = vv, "liqlvl");
                menu.Items.Add(mi);
            }
            menu.Items.Add(new Separator());
            menu.Items.Add(new MenuItem { Header = Lang.T("Maye rəngi"), IsEnabled = false, FontWeight = FontWeights.Bold });
            foreach (var (name, hex) in LiquidColors)
            {
                string h = hex;
                var mi = new MenuItem { Header = "   " + Lang.T(name), IsChecked = string.Equals(curC, hex, StringComparison.OrdinalIgnoreCase) };
                try { mi.Icon = new System.Windows.Shapes.Rectangle { Width = 14, Height = 14, Fill = (Brush)new BrushConverter().ConvertFromString(hex) }; } catch { }
                mi.Click += (s, e) => Shape(x => x.LiqColor = h, "liqcol");
                menu.Items.Add(mi);
            }
            menu.PlacementTarget = _liquidBtn;
            menu.IsOpen = true;
        }

        private void BuildTextPanel()
        {
            var wrap = new WrapPanel { Orientation = Orientation.Horizontal };
            wrap.Children.Add(new TextBlock { Text = "Mətn:", Foreground = Res.Hex("#4FC1FF"), FontWeight = FontWeights.Bold, Margin = new Thickness(0, 0, 10, 0), VerticalAlignment = VerticalAlignment.Center });
            wrap.Children.Add(SliderGroup("Şrift ölçüsü:", 8, 160, out _sFont, out _vFont, v =>
            {
                var tb = SelectedText;
                if (tb == null) return;
                double old = tb.FontSize;
                tb.FontSize = v;
                B.Cur.Undo.Push(new UndoAction(() => tb.FontSize = old, () => tb.FontSize = v, mergeKey: (tb, "font")));
            }, 120));
            wrap.Children.Add(Btn(new TextBlock { Text = "✎ Redaktə", Foreground = Brushes.White }, "Mətni redaktə et (iki dəfə klik)", () =>
            {
                var tb = SelectedText;
                if (tb == null) return;
                C.SetTool(Tool.Text);
                C.FocusOverlay();
                tb.Focus();
            }));
            wrap.Children.Add(Btn(new TextBlock { Text = "⧉ Kopyala", Foreground = Brushes.White }, "Kopyala", C.DuplicateSelection));
            wrap.Children.Add(Btn(new TextBlock { Text = "🗑 Sil", FontFamily = IconFont, Foreground = Brushes.White }, "Sil (Delete)", () => B.DeleteSelection()));
            _textPanel = Panel(wrap);
            _outer.Children.Add(_textPanel);
        }

        public void UpdateSelectionPanels()
        {
            var sh = SelectedShape;
            _shapePanel.Visibility = sh != null ? Visibility.Visible : Visibility.Collapsed;
            if (sh != null) LoadShapePanel();
            else { B.FaceColorMode = false; }
            var tb = SelectedText;
            _textPanel.Visibility = tb != null ? Visibility.Visible : Visibility.Collapsed;
            if (tb != null) { _loading = true; _sFont.Value = Math.Min(160, Math.Max(8, tb.FontSize)); _loading = false; }
        }

        // ------------------------------------------------------------------
        // Fənn simvolları
        // ------------------------------------------------------------------
        public static readonly (string name, string[] syms)[] Subjects =
        {
            ("Riyaziyyat", new[] { "√", "∛", "π", "∞", "∑", "∏", "∫", "∆", "∠", "⊥", "∥", "≈", "≠", "≡", "≤", "≥", "±", "×", "÷", "°", "∈", "∉", "⊂", "∪", "∩", "∅", "ℕ", "ℤ", "ℚ", "ℝ", "α", "β", "γ", "θ", "φ", "x²", "x³", "½", "⅓", "¼", "⇒", "⇔", "∀", "∃", "log", "lim", "sin", "cos", "tg", "ctg" }),
            ("Fizika", new[] { "Ω", "μ", "λ", "ρ", "ω", "Δ", "Φ", "Ψ", "η", "τ", "ν", "ε", "σ", "→", "↑", "↓", "←", "⇌", "℃", "K", "Å", "ħ", "∝", "F⃗", "v⃗", "a⃗", "m/s", "m/s²", "N", "J", "W", "Pa", "Hz", "V", "A" }),
            ("Kimya", new[] { "→", "⇌", "↑", "↓", "Δ", "H₂O", "CO₂", "O₂", "H₂", "N₂", "H₂SO₄", "HCl", "HNO₃", "NaOH", "NaCl", "CaCO₃", "NH₃", "CH₄", "C₂H₅OH", "⁺", "⁻", "²⁺", "³⁺", "²⁻", "₂", "₃", "₄", "(aq)", "(s)", "(g)", "(l)" }),
            ("İnformatika", new[] { "∧", "∨", "¬", "⊕", "⇒", "⇔", "0", "1", "{ }", "[ ]", "( )", "&&", "||", "!=", "==", "<=", ">=", ":=", "←", "→", "✓", "✗", "if", "else", "for", "while", "print()", "input()" }),
        };

        private void BuildSymbolPanel()
        {
            var sp = new StackPanel();
            var tabs = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 0, 0, 4) };
            _symbolButtons = new WrapPanel { MaxWidth = 640 };
            foreach (var (name, syms) in Subjects)
            {
                var n = name; var ss = syms;
                tabs.Children.Add(Btn(new TextBlock { Text = n, Foreground = Brushes.White }, n, () => LoadSymbols(ss)));
            }
            sp.Children.Add(tabs);
            sp.Children.Add(_symbolButtons);
            _symbolPanel = Panel(sp);
            _symbolPanel.BorderBrush = Res.Hex("#444444");
            _outer.Children.Add(_symbolPanel);
            LoadSymbols(Subjects[0].syms);
        }

        private void LoadSymbols(string[] syms)
        {
            _symbolButtons.Children.Clear();
            foreach (var s in syms)
            {
                var sym = s;
                var b = Btn(new TextBlock { Text = sym, FontSize = 15, Foreground = Brushes.White, FontFamily = new FontFamily("Cambria Math, Segoe UI Symbol, Segoe UI") }, "Lövhəyə əlavə et", () => C.InsertSymbol(sym));
                _symbolButtons.Children.Add(b);
            }
        }

        private void ToggleSymbols()
        {
            _symbolPanel.Visibility = _symbolPanel.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
            Refresh();
        }

        // ------------------------------------------------------------------
        // Yeniləmə
        // ------------------------------------------------------------------
        public void ApplyScale()
        {
            double k = C.Settings.LargeButtons ? 1.35 : 1.0;
            _chrome.LayoutTransform = new ScaleTransform(k, k);
            UpdateMaxSize();
        }

        private void ToggleOrientation()
        {
            C.Settings.ToolbarVertical = !C.Settings.ToolbarVertical;
            C.Settings.Save();
            ApplyOrientation();
        }

        public void ApplyOrientation()
        {
            bool v = C.Settings.ToolbarVertical;
            _main.Orientation = v ? Orientation.Vertical : Orientation.Horizontal;
            if (_penFly != null) _penFly.Placement = MenuPlacement;
            if (_bgFly != null) _bgFly.Placement = MenuPlacement;
            _outer.Orientation = v ? Orientation.Horizontal : Orientation.Vertical;
            foreach (var s in _separators)
            {
                s.Width = v ? double.NaN : 1;
                s.Height = v ? 1 : double.NaN;
                s.Margin = v ? new Thickness(4, 3, 4, 3) : new Thickness(3, 4, 3, 4);
            }
            foreach (var p in new[] { _shapePanel, _textPanel, _symbolPanel })
                if (p != null) p.Margin = v ? new Thickness(6, 0, 0, 0) : new Thickness(0, 6, 0, 0);
            UpdateMaxSize();
        }

        public void UpdateMaxSize()
        {
            var m = C.Overlay?.Monitor;
            if (m == null) return;
            double wDip = m.Work.Width / m.Scale, hDip = m.Work.Height / m.Scale;
            double k = C.Settings.LargeButtons ? 1.35 : 1.0;
            if (C.Settings.ToolbarVertical)
            {
                // Şaquli rejimdə yığcam 2 sütunlu şəbəkə: hündürlüyü düymələrin yarısına görə məhdudlaşdırırıq
                int n = ToolButtons().Count(b => b.Visibility == Visibility.Visible);
                double twoCol = Math.Ceiling(Math.Max(2, n) / 2.0) * 32 + 16;
                _main.MaxHeight = Math.Min(hDip / k - 40, twoCol);
                _main.MaxWidth = double.PositiveInfinity;
            }
            else { _main.MaxWidth = wDip / k - 40; _main.MaxHeight = double.PositiveInfinity; }
        }

        public void Refresh()
        {
            foreach (var kv in _toolBtns) kv.Value.Background = (B.Tool == kv.Key && !C.DesktopMode) ? Active : Normal;
            _btnShapes.Background = B.Tool == Tool.Shape && !C.DesktopMode ? Active : Normal;
            _btnDesktop.Background = C.DesktopMode ? Green : Normal;
            _eraserGlyph.Text = B.EraseWholeStroke ? "🧽" : "🧹";
            _btnEraser.ToolTip = Lang.T(B.EraseWholeStroke ? "Pozan: BÜTÖV XƏTT (yenidən basın: nöqtəvi)" : "Pozan: NÖQTƏVİ (yenidən basın: bütöv xətt)");
            _btnRuler.Background = C.Overlay.Ruler.Visibility == Visibility.Visible ? Active : Normal;
            _btnSymbols.Background = _symbolPanel.Visibility == Visibility.Visible ? Active : Normal;
            _btnUndo.IsEnabled = B.Cur.Undo.CanUndo;
            _btnRedo.IsEnabled = B.Cur.Undo.CanRedo;
            ((TextBlock)_btnPage.Content).Text = $"{B.Index + 1}/{B.Pages.Count}";
            _thickTxt.Text = $"{B.Thickness:0}px";
            if (_zoomTxt != null) { _zoomTxt.Text = $"{B.Zoom * 100:0}%"; _btnZoom.Visibility = B.CanZoom ? Visibility.Visible : Visibility.Collapsed; }
            if (_toolBtns.TryGetValue(Tool.Pen, out var penBtn) && penBtn.Content is TextBlock pg) pg.Text = BrushKinds.Icon(B.Brush);
            _colorDot.Opacity = Math.Max(0.3, B.Opacity);
            SyncColorPanel();
            _colorDot.Background = new SolidColorBrush(B.Color);
            if (_bgDot != null) _bgDot.Background = BgDotBrush();
            RefreshFlyActive();
        }

        public void SetRecordingState(bool recording, bool paused, string timer)
        {
            _btnRec.Background = !recording ? Normal : paused ? Res.Hex("#B45309") : Res.Hex("#991B1B");
            _recIcon.Text = recording ? "⏹" : "⏺";
            _recIcon.Foreground = recording ? Brushes.White : Res.Hex("#EF4444");
            _recTimer.Visibility = recording ? Visibility.Visible : Visibility.Collapsed;
            _recTimer.Text = timer ?? "";
            _btnPause.Visibility = recording ? Visibility.Visible : Visibility.Collapsed;
            _pauseGlyph.Text = paused ? "▶" : "⏸";
        }

        public void BlinkRecord(bool on) => _recIcon.Opacity = on ? 1 : 0.35;
    }
}
