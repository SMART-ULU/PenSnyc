using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

namespace PenSync
{
    public enum Tool { Select, Pen, Marker, Eraser, Text, Note, Shape, Ocr }

    public enum BgMode { Transparent, White, Black, Chalk, Grid, Lined, Dots, Mm, Iso, Staff, Hand }

    public sealed class Page
    {
        public readonly StrokeCollection Strokes = new StrokeCollection();
        public List<UIElement> Elements = new List<UIElement>();
        public BgMode Bg = BgMode.Transparent;
        public readonly UndoManager Undo = new UndoManager();
        /// <summary>Səhifə zolağı üçün kiçik şəkil (yalnız dəyişəndə yenidən çəkilir).</summary>
        public BitmapSource Thumb;
        public bool ThumbDirty = true;
        /// <summary>Bu səhifənin görünüşü (böyütmə və sürüşdürmə).</summary>
        public Matrix View = Matrix.Identity;
    }

    /// <summary>
    /// Lövhənin məntiqi: InkCanvas, səhifələr, alətlər, geri al / irəli al.
    /// Pəncərədən asılı deyil — OverlayWindow onu sadəcə göstərir.
    /// </summary>
    public sealed class Board
    {
        public readonly InkCanvas Ink;
        public readonly Grid Root;
        private readonly Rectangle _bgRect;   // fon ayrıca qatda: InkCanvas fonu yalnız "klik tutmaq" üçündür
        private readonly Canvas _overlayLayer; // seçim çərçivəsi və s.
        private readonly Canvas _world;
        private readonly MatrixTransform _viewTf = new MatrixTransform(Matrix.Identity);
        public const double WorldW = 16000, WorldH = 10000;
        public readonly List<Page> Pages = new List<Page>();
        public int Index { get; private set; }
        public Page Cur => Pages[Index];

        public Tool Tool { get; private set; } = Tool.Pen;
        public string PendingShape { get; private set; }
        public string PendingIcon { get; private set; }
        public bool EraseWholeStroke { get; set; }
        public double EraserSize { get; set; } = 28;
        public double BgScale { get; set; } = 1.0;
        public Color? BgColor { get; set; } = null;
        public Color Color { get; private set; } = Colors.Red;
        /// <summary>3D üzü lövhədə toxunub rəngləmə rejimi (Toolbar-dan idarə olunur).</summary>
        public bool FaceColorMode;
        public double Thickness { get; private set; } = 4;
        public bool PenOnly { get; set; }
        public string Brush { get; private set; } = "pen";
        public double Opacity { get; private set; } = 1.0;
        public bool HoldToLine { get; set; } = true;
        public bool Recognize { get; set; }
        public bool GridSnapEnabled { get; set; } = true;
        private bool _seeThrough;

        /// <summary>Yeni xətt yığılanda çağırılır (xətkeşə yapışdırma üçün).</summary>
        public Action<Stroke> StrokeCollectedHook;
        /// <summary>Əl yazısı sahəsi seçildi (null = bütün lövhə).</summary>
        public event Action<Rect?> OcrRegionSelected;
        public event Action StateChanged;        // geri al / səhifə / alət dəyişdi
        public event Action SelectionChanged;

        public Board()
        {
            // Lövhə ekrandan qat-qat böyük "dünya"dır; görünüş böyüdülüb sürüşdürülə bilər
            Root = new Grid { ClipToBounds = true, Background = Brushes.Transparent };
            _world = new Canvas { Width = WorldW, Height = WorldH, HorizontalAlignment = HorizontalAlignment.Left, VerticalAlignment = VerticalAlignment.Top, RenderTransform = _viewTf };
            _bgRect = new Rectangle { IsHitTestVisible = false, Width = WorldW, Height = WorldH };
            Ink = new InkCanvas
            {
                Background = new SolidColorBrush(Color.FromArgb(1, 255, 255, 255)),
                UseCustomCursor = false,
                ClipToBounds = true,
                MoveEnabled = true,
                ResizeEnabled = true,
                Width = WorldW,
                Height = WorldH,
            };
            _overlayLayer = new Canvas { IsHitTestVisible = false, Width = WorldW, Height = WorldH };
            _world.Children.Add(_bgRect);
            _world.Children.Add(Ink);
            _world.Children.Add(_overlayLayer);
            Root.Children.Add(_world);
            BuildPenRing();
            Ink.MouseLeave += (s, e) => _penRing.Visibility = Visibility.Collapsed;
            Root.PreviewMouseWheel += OnWheel;
            Root.AddHandler(UIElement.PreviewMouseDownEvent, new MouseButtonEventHandler(OnPanDown), true);
            Root.PreviewMouseMove += OnPanMove;
            Root.PreviewMouseUp += OnPanUp;
            Root.PreviewTouchDown += OnTouchDown;
            Root.PreviewTouchMove += OnTouchMove;
            Root.PreviewTouchUp += OnTouchUp;
            Root.LostTouchCapture += OnTouchLost;
            Root.TouchLeave += OnTouchLost;
            // Siçanla basanda da əvvəlcə vəziyyəti yoxla (InkCanvas-dan ƏVVƏL işləyir)
            Root.AddHandler(UIElement.PreviewMouseDownEvent, new MouseButtonEventHandler((s, e) => { if (e.ChangedButton == MouseButton.Left && e.StylusDevice == null) EnsureInkReady(); }), true);

            Ink.StrokeCollected += (s, e) =>
            {
                try { OnStrokeCollected(e.Stroke); } catch (Exception ex) { Log.Error("StrokeCollected", ex); }
            };
            _holdTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMilliseconds(550) };
            _holdTimer.Tick += (s, e) => { _holdTimer.Stop(); OnHold(); };

            Ink.AddHandler(UIElement.PreviewMouseLeftButtonDownEvent, new MouseButtonEventHandler(OnDown), true);
            Ink.AddHandler(UIElement.PreviewMouseMoveEvent, new MouseEventHandler(OnMove), true);
            Ink.AddHandler(UIElement.PreviewMouseLeftButtonUpEvent, new MouseButtonEventHandler(OnUp), true);
            Ink.LostMouseCapture += (s, e) => EndGesture();
            Ink.AddHandler(UIElement.PreviewStylusUpEvent, new StylusEventHandler((s, e) => EndGestureLater()), true);
            Ink.AddHandler(UIElement.PreviewTouchUpEvent, new EventHandler<TouchEventArgs>((s, e) => EndGestureLater()), true);
            Ink.PreviewStylusDown += (s, e) =>
            {
                EnsureInkReady();
                if (PenOnly && e.StylusDevice?.TabletDevice?.Type == TabletDeviceType.Touch) { e.Handled = true; return; }
                BeginGesture();
            };

            Ink.SelectionMoving += (s, e) => BeginSelectionTransform();
            Ink.SelectionResizing += (s, e) => BeginSelectionTransform();
            Ink.SelectionMoved += (s, e) => { EndSelectionTransform(); _shapeAdorner?.InvalidateVisual(); };
            Ink.SelectionResized += (s, e) => { EndSelectionTransform(); _shapeAdorner?.InvalidateVisual(); };
            Ink.SelectionChanged += (s, e) => { UpdateShapeAdorner(); SelectionChanged?.Invoke(); };

            AddPage();
            SetTool(Tool.Pen);
        }

        // ==================================================================
        // Səhifələr
        // ==================================================================
        public void AddPage(bool switchTo = true)
        {
            var p = new Page();
            p.Strokes.StrokesChanged += (s, e) => OnStrokesChanged(p, e);
            p.Undo.Changed += () => { p.ThumbDirty = true; StateChanged?.Invoke(); };
            if (Pages.Count > 0) p.Bg = Cur.Bg == BgMode.Transparent ? BgMode.Transparent : Cur.Bg;
            int at = Pages.Count == 0 ? 0 : Index + 1;
            Pages.Insert(at, p);
            if (Pages.Count == 1) { Index = 0; Attach(p); }
            else if (switchTo) SwitchTo(at);
            StateChanged?.Invoke();
        }

        public void DeletePage()
        {
            if (Pages.Count <= 1) { ClearPage(); return; }
            int i = Index;
            Detach();
            Pages.RemoveAt(i);
            Index = Math.Min(i, Pages.Count - 1);
            Attach(Cur);
            StateChanged?.Invoke();
        }

        public void SwitchTo(int i)
        {
            if (i < 0 || i >= Pages.Count || (i == Index && Ink.Strokes == Pages[i].Strokes)) return;
            Detach();
            Index = i;
            Attach(Cur);
            StateChanged?.Invoke();
        }

        private void Detach()
        {
            Ink.Select(new StrokeCollection());
            // Səhifədən çıxmazdan əvvəl onun kiçik şəklini yadda saxla
            try { if (Cur.ThumbDirty || Cur.Thumb == null) { Cur.Thumb = RenderThumb(ThumbWidth); Cur.ThumbDirty = false; } }
            catch (Exception ex) { Log.Error("Thumb", ex); }
            Cur.Elements = Ink.Children.Cast<UIElement>().ToList();
            Ink.Children.Clear();
        }

        private void Attach(Page p)
        {
            _viewTf.Matrix = p.View;
            ViewChanged?.Invoke();
            Ink.Strokes = p.Strokes;
            foreach (var el in p.Elements) Ink.Children.Add(el);
            ApplyBackground();
        }

        /// <summary>Səhifəni sola (-1) və ya sağa (+1) köçürür.</summary>
        public void MovePage(int i, int delta)
        {
            int j = i + delta;
            if (i < 0 || j < 0 || i >= Pages.Count || j >= Pages.Count) return;
            var cur = Cur;
            (Pages[i], Pages[j]) = (Pages[j], Pages[i]);
            Index = Pages.IndexOf(cur);
            StateChanged?.Invoke();
        }

        public const double ThumbWidth = 168;

        /// <summary>Səhifənin kiçik şəkli. Cari səhifə canlı çəkilir, digərləri yaddaşdan götürülür.</summary>
        public BitmapSource ThumbFor(Page p)
        {
            if (p == Cur)
            {
                if (p.ThumbDirty || p.Thumb == null) { p.Thumb = RenderThumb(ThumbWidth); p.ThumbDirty = false; }
                return p.Thumb;
            }
            if (p.Thumb == null) { p.Thumb = RenderStrokesThumb(p, ThumbWidth); p.ThumbDirty = false; }
            return p.Thumb;
        }

        private double AspectHeight(double w)
        {
            double rw = Root.ActualWidth > 10 ? Root.ActualWidth : 1600, rh = Root.ActualHeight > 10 ? Root.ActualHeight : 900;
            return Math.Round(w * rh / rw);
        }

        /// <summary>Cari səhifəni kiçik şəkil kimi çəkir (seçimi pozmadan).</summary>
        private BitmapSource RenderThumb(double w)
        {
            double rw = Math.Max(1, Root.ActualWidth), rh = Math.Max(1, Root.ActualHeight);
            double h = AspectHeight(w), k = w / rw;
            var dv = new DrawingVisual();
            using (var dc = dv.RenderOpen())
            {
                dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                dc.PushTransform(new ScaleTransform(k, k));
                dc.DrawRectangle(new VisualBrush(Root) { Stretch = Stretch.None, AlignmentX = AlignmentX.Left, AlignmentY = AlignmentY.Top }, null, new Rect(0, 0, rw, rh));
                dc.Pop();
            }
            var rtb = new RenderTargetBitmap((int)w * 2, (int)h * 2, 192, 192, PixelFormats.Pbgra32);
            rtb.Render(dv);
            rtb.Freeze();
            return rtb;
        }

        /// <summary>Heç açılmamış səhifə (məs. fayldan yüklənib): yalnız xətlər və fiqurlar.</summary>
        private BitmapSource RenderStrokesThumb(Page p, double w)
        {
            double rw = Root.ActualWidth > 10 ? Root.ActualWidth : 1600;
            double h = AspectHeight(w), k = w / rw;
            var dv = new DrawingVisual();
            using (var dc = dv.RenderOpen())
            {
                dc.DrawRectangle(MakeBackground(p.Bg) ?? Brushes.White, null, new Rect(0, 0, w, h));
                dc.PushTransform(new ScaleTransform(k, k));
                p.Strokes.Draw(dc);
                foreach (var el in p.Elements)
                {
                    double x = InkCanvas.GetLeft(el), y = InkCanvas.GetTop(el);
                    if (double.IsNaN(x)) x = 0;
                    if (double.IsNaN(y)) y = 0;
                    var fe = el as FrameworkElement;
                    double ew = fe != null && !double.IsNaN(fe.Width) ? fe.Width : 60, eh = fe != null && !double.IsNaN(fe.Height) ? fe.Height : 30;
                    if (el is Image img && img.Source != null) dc.DrawImage(img.Source, new Rect(x, y, ew, eh));
                    else dc.DrawRectangle(null, new Pen(Brushes.Gray, 2 / k), new Rect(x, y, ew, eh));
                }
                dc.Pop();
            }
            var rtb = new RenderTargetBitmap((int)w * 2, (int)h * 2, 192, 192, PixelFormats.Pbgra32);
            rtb.Render(dv);
            rtb.Freeze();
            return rtb;
        }

        /// <summary>Səhifənin elementləri (cari səhifə üçün birbaşa lövhədən).</summary>
        public List<UIElement> ElementsOf(Page p) =>
            p == Cur ? Ink.Children.Cast<UIElement>().ToList() : p.Elements.ToList();

        /// <summary>Cari səhifədən sonra yeni səhifələr əlavə edir (PDF / PowerPoint idxalı).</summary>
        public void InsertPages(IEnumerable<List<UIElement>> pagesElements)
        {
            int at = Index + 1;
            Page first = null;
            foreach (var els in pagesElements)
            {
                var p = new Page { Bg = BgMode.White, Elements = els };
                p.Strokes.StrokesChanged += (s, e) => OnStrokesChanged(p, e);
                p.Undo.Changed += () => { p.ThumbDirty = true; StateChanged?.Invoke(); };
                Pages.Insert(at++, p);
                first ??= p;
            }
            if (first != null) SwitchTo(Pages.IndexOf(first));
            StateChanged?.Invoke();
        }

        /// <summary>Layihə açılanda: bütün səhifələri əvəz edir.</summary>
        public void ReplaceAll(List<(BgMode bg, StrokeCollection strokes, List<UIElement> els)> pages)
        {
            Ink.Select(new StrokeCollection());
            Ink.Children.Clear();
            Pages.Clear();
            foreach (var (bg, strokes, els) in pages)
            {
                var p = new Page { Bg = bg };
                p.Strokes.Add(strokes);
                p.Elements = els;
                p.Strokes.StrokesChanged += (s, e) => OnStrokesChanged(p, e);
                p.Undo.Changed += () => { p.ThumbDirty = true; StateChanged?.Invoke(); };
                Pages.Add(p);
            }
            if (Pages.Count == 0) { AddPage(); return; }
            Index = 0;
            Attach(Cur);
            StateChanged?.Invoke();
        }

        // ==================================================================
        // Geri al qeydiyyatı
        // ==================================================================
        private void OnStrokesChanged(Page p, StrokeCollectionChangedEventArgs e)
        {
            if (p.Undo.IsApplying) return;
            if (e.Added.All(BrushKinds.IsLaser) && e.Removed.All(BrushKinds.IsLaser)) return;
            var added = new StrokeCollection(e.Added);
            var removed = new StrokeCollection(e.Removed);
            if (added.Count == 0 && removed.Count == 0) return;
            var sc = p.Strokes;
            p.Undo.Push(new UndoAction(
                () => { foreach (var s in added) if (sc.Contains(s)) sc.Remove(s); foreach (var s in removed) if (!sc.Contains(s)) sc.Add(s); },
                () => { foreach (var s in removed) if (sc.Contains(s)) sc.Remove(s); foreach (var s in added) if (!sc.Contains(s)) sc.Add(s); }));
        }

        public void Undo() { EndGesture(); Ink.Select(new StrokeCollection()); Cur.Undo.Undo(); }
        public void Redo() { EndGesture(); Ink.Select(new StrokeCollection()); Cur.Undo.Redo(); }

        /// <summary>InkCanvas-ın öz yapışdırması (Ctrl+V ilə kopyalanmış xətlər) — geri alına bilən.</summary>
        public bool PasteInk()
        {
            if (!Ink.CanPaste()) return false;
            var before = Ink.Children.Cast<UIElement>().ToList();
            Cur.Undo.BeginGroup();
            try
            {
                Ink.Paste(new Point(40, 40));
                var added = Ink.Children.Cast<UIElement>().Where(e => !before.Contains(e)).ToList();
                foreach (var el in added)
                {
                    var ink = Ink; var e2 = el;
                    Cur.Undo.Push(new UndoAction(() => ink.Children.Remove(e2), () => { if (!ink.Children.Contains(e2)) ink.Children.Add(e2); }));
                    if (el is TextBox tb) WireText(tb);
                }
            }
            finally { Cur.Undo.EndGroup(); }
            return true;
        }

        public void CutSelection()
        {
            Ink.CopySelection();
            DeleteSelection();
        }

        public void AddElement(UIElement el, double x, double y, bool record = true)
        {
            InkCanvas.SetLeft(el, x);
            InkCanvas.SetTop(el, y);
            Ink.Children.Add(el);
            if (!record) return;
            var ink = Ink;
            Cur.Undo.Push(new UndoAction(
                () => ink.Children.Remove(el),
                () => { if (!ink.Children.Contains(el)) ink.Children.Add(el); }) { Tag = el });
        }

        public void RemoveElements(IEnumerable<UIElement> els)
        {
            var list = els.Where(e => Ink.Children.Contains(e)).ToList();
            if (list.Count == 0) return;
            var idx = list.Select(e => Ink.Children.IndexOf(e)).ToList();
            foreach (var e in list) Ink.Children.Remove(e);
            var ink = Ink;
            Cur.Undo.Push(new UndoAction(
                () =>
                {
                    for (int i = 0; i < list.Count; i++)
                        if (!ink.Children.Contains(list[i])) ink.Children.Insert(Math.Min(idx[i], ink.Children.Count), list[i]);
                },
                () => { foreach (var e in list) ink.Children.Remove(e); }));
        }

        public void DeleteSelection()
        {
            var strokes = Ink.GetSelectedStrokes();
            var els = Ink.GetSelectedElements().ToList();
            if (strokes.Count == 0 && els.Count == 0) return;
            Cur.Undo.BeginGroup();
            Ink.Select(new StrokeCollection());
            if (strokes.Count > 0) Ink.Strokes.Remove(strokes);
            RemoveElements(els);
            Cur.Undo.EndGroup();
        }

        public void ClearPage()
        {
            Ink.Select(new StrokeCollection());
            Cur.Undo.BeginGroup();
            if (Ink.Strokes.Count > 0) Ink.Strokes.Remove(new StrokeCollection(Ink.Strokes));
            RemoveElements(Ink.Children.Cast<UIElement>().ToList());
            Cur.Undo.EndGroup();
        }

        // Seçilmiş obyektlərin sürüşdürülməsi / ölçüsünün dəyişdirilməsi
        private Rect _selBefore;
        private StrokeCollection _selStrokes;
        private List<(UIElement el, Rect r)> _selElsBefore;

        private static Rect ElRect(UIElement el)
        {
            var fe = el as FrameworkElement;
            double l = InkCanvas.GetLeft(el), t = InkCanvas.GetTop(el);
            if (double.IsNaN(l)) l = 0;
            if (double.IsNaN(t)) t = 0;
            double w = fe != null ? (double.IsNaN(fe.Width) ? fe.ActualWidth : fe.Width) : el.RenderSize.Width;
            double h = fe != null ? (double.IsNaN(fe.Height) ? fe.ActualHeight : fe.Height) : el.RenderSize.Height;
            return new Rect(l, t, w, h);
        }

        private static void SetElRect(UIElement el, Rect r)
        {
            InkCanvas.SetLeft(el, r.X);
            InkCanvas.SetTop(el, r.Y);
            if (el is FrameworkElement fe) { fe.Width = r.Width; fe.Height = r.Height; }
        }

        private void BeginSelectionTransform()
        {
            if (_selStrokes != null) return;
            _selBefore = Ink.GetSelectionBounds();
            _selStrokes = Ink.GetSelectedStrokes();
            _selElsBefore = Ink.GetSelectedElements().Select(e => (e, ElRect(e))).ToList();
        }

        private void EndSelectionTransform()
        {
            if (_selStrokes == null) return;
            var after = Ink.GetSelectionBounds();
            var strokes = _selStrokes;
            var before = _selBefore;
            var elsBefore = _selElsBefore;
            var elsAfter = elsBefore.Select(x => (x.el, ElRect(x.el))).ToList();
            _selStrokes = null;
            if (before.IsEmpty || after.IsEmpty || before == after) return;

            Matrix fwd = RectToRect(before, after), back = RectToRect(after, before);
            Cur.Undo.Push(new UndoAction(
                () => { foreach (var s in strokes) s.Transform(back, false); foreach (var (el, r) in elsBefore) SetElRect(el, r); },
                () => { foreach (var s in strokes) s.Transform(fwd, false); foreach (var (el, r) in elsAfter) SetElRect(el, r); }));
        }

        private static Matrix RectToRect(Rect a, Rect b)
        {
            var m = Matrix.Identity;
            m.Translate(-a.X, -a.Y);
            m.Scale(a.Width > 0.01 ? b.Width / a.Width : 1, a.Height > 0.01 ? b.Height / a.Height : 1);
            m.Translate(b.X, b.Y);
            return m;
        }

        // ==================================================================
        // Alətlər
        // ==================================================================
        public void SetTool(Tool t, string shapeKind = null, string icon = null)
        {
            Tool = t;
            PendingShape = t == Tool.Shape ? shapeKind : null;
            PendingIcon = t == Tool.Shape ? icon : null;
            if (t != Tool.Select) Ink.Select(new StrokeCollection());
            switch (t)
            {
                case Tool.Select: Ink.EditingMode = InkCanvasEditingMode.Select; break;
                case Tool.Pen:
                case Tool.Marker: Ink.EditingMode = InkCanvasEditingMode.Ink; break;
                case Tool.Eraser:
                    Ink.EditingMode = EraseWholeStroke ? InkCanvasEditingMode.EraseByStroke : InkCanvasEditingMode.EraseByPoint;
                    break;
                default: Ink.EditingMode = InkCanvasEditingMode.None; break;
            }
            // Qələm / marker: sistem kursoru gizlənir, onun yerinə rəngli halqa qələmin ucunu göstərir
            Ink.UseCustomCursor = t == Tool.Pen || t == Tool.Marker || t == Tool.Text || t == Tool.Note || t == Tool.Shape || t == Tool.Ocr;
            if (t != Tool.Pen && t != Tool.Marker && _penRing != null) _penRing.Visibility = Visibility.Collapsed;
            Ink.Cursor = t switch
            {
                Tool.Pen or Tool.Marker => Cursors.None,
                Tool.Text => Cursors.IBeam,
                Tool.Note => Cursors.Hand,
                Tool.Shape => Cursors.Cross,
                Tool.Ocr => Cursors.Cross,
                _ => null
            };
            ApplyDrawingAttributes();
            StateChanged?.Invoke();
        }

        public void SetColor(Color c)
        {
            Color = c;
            ApplyDrawingAttributes();
            ApplyToSelection(color: c);
        }

        public void SetBrush(string brush)
        {
            Brush = brush ?? "pen";
            ApplyDrawingAttributes();
        }

        public void SetOpacity(double o)
        {
            Opacity = Math.Clamp(o, 0.05, 1);
            ApplyDrawingAttributes();
        }

        public void SetThickness(double t)
        {
            Thickness = Math.Max(1, Math.Min(60, t));
            ApplyDrawingAttributes();
            ApplyToSelection(thickness: Thickness);
        }

        private void ApplyDrawingAttributes()
        {
            var da = new DrawingAttributes
            {
                Color = Color.FromArgb((byte)Math.Round(255 * Math.Clamp(Opacity, 0.05, 1)), Color.R, Color.G, Color.B),
                FitToCurve = true,
                IgnorePressure = false,
                StylusTip = StylusTip.Ellipse,
                Width = Thickness,
                Height = Thickness,
            };
            if (Tool == Tool.Pen) BrushKinds.Configure(da, Brush, Thickness);
            if (Tool == Tool.Marker)
            {
                da.IsHighlighter = true;
                da.StylusTip = StylusTip.Rectangle;
                da.Width = Thickness * 2.2;
                da.Height = Thickness * 5;
                da.IgnorePressure = true;
            }
            Ink.DefaultDrawingAttributes = da;
            double es = Math.Max(6, EraserSize);
            Ink.EraserShape = new EllipseStylusShape(es, es);
            if (Tool == Tool.Eraser)
                Ink.EditingMode = EraseWholeStroke ? InkCanvasEditingMode.EraseByStroke : InkCanvasEditingMode.EraseByPoint;
        }

        /// <summary>Pozan ölçüsü və rejimini təyin edir.</summary>
        public void SetEraser(double size, bool whole)
        {
            EraserSize = Math.Max(6, size);
            EraseWholeStroke = whole;
            ApplyDrawingAttributes();
        }

        /// <summary>Seçilmiş obyektlərin rəngini/qalınlığını dəyişir (geri alına bilər).</summary>
        private void ApplyToSelection(Color? color = null, double? thickness = null)
        {
            if (Tool != Tool.Select) return;
            var strokes = Ink.GetSelectedStrokes();
            var els = Ink.GetSelectedElements();
            if (strokes.Count == 0 && els.Count == 0) return;

            var oldStroke = strokes.Select(s => s.DrawingAttributes.Clone()).ToList();
            var oldEls = els.Select(e => Snapshot(e)).ToList();
            foreach (var s in strokes)
            {
                if (color.HasValue) s.DrawingAttributes.Color = color.Value;
                if (thickness.HasValue && !s.DrawingAttributes.IsHighlighter) { s.DrawingAttributes.Width = thickness.Value; s.DrawingAttributes.Height = thickness.Value; }
            }
            foreach (var e in els)
            {
                if (e is ShapeElement sh)
                {
                    if (color.HasValue) sh.StrokeColor = color.Value;
                    if (thickness.HasValue) sh.Thickness = thickness.Value;
                }
                else if (e is TextBox tb && color.HasValue && !IsNote(tb))
                {
                    tb.Foreground = new SolidColorBrush(color.Value);
                }
            }
            var newStroke = strokes.Select(s => s.DrawingAttributes.Clone()).ToList();
            var newEls = els.Select(e => Snapshot(e)).ToList();
            var sl = strokes.ToList(); var el = els.ToList();
            Cur.Undo.Push(new UndoAction(
                () => { for (int i = 0; i < sl.Count; i++) sl[i].DrawingAttributes = oldStroke[i].Clone(); for (int i = 0; i < el.Count; i++) Restore(el[i], oldEls[i]); },
                () => { for (int i = 0; i < sl.Count; i++) sl[i].DrawingAttributes = newStroke[i].Clone(); for (int i = 0; i < el.Count; i++) Restore(el[i], newEls[i]); },
                mergeKey: "style:" + string.Join(",", sl.Select(s => s.GetHashCode())) + string.Join(",", el.Select(e => e.GetHashCode()))));
        }

        private static object Snapshot(UIElement e) => e switch
        {
            ShapeElement sh => sh.GetState(),
            TextBox tb => tb.Foreground,
            _ => null
        };

        private static void Restore(UIElement e, object snap)
        {
            if (e is ShapeElement sh && snap is ShapeState st) sh.SetState(st);
            else if (e is TextBox tb && snap is Brush b) tb.Foreground = b;
        }

        /// <summary>Fiqurun vəziyyətini dəyişib geri al addımı kimi qeyd edir (slayderlər üçün birləşdirilir).</summary>
        public void ChangeShape(ShapeElement sh, Action<ShapeElement> change, string what)
        {
            var before = sh.GetState();
            change(sh);
            var after = sh.GetState();
            Cur.Undo.Push(new UndoAction(() => sh.SetState(before), () => sh.SetState(after), mergeKey: (sh, what)));
        }

        // ---- Lövhədə fırlatma tutacağı (adorner) ----
        private ShapeAdorner _shapeAdorner;
        private void UpdateShapeAdorner()
        {
            var layer = AdornerLayer.GetAdornerLayer(Ink);
            if (_shapeAdorner != null) { _shapeAdorner.Detach(); layer?.Remove(_shapeAdorner); _shapeAdorner = null; }
            if (layer == null) return;
            var sel = Ink.GetSelectedElements();
            if (sel.Count == 1 && sel[0] is ShapeElement sh)
            {
                _shapeAdorner = new ShapeAdorner(sh, this);
                layer.Add(_shapeAdorner);
            }
        }
        /// <summary>Fiqurun əvvəl/sonra vəziyyətini geri-al yığınına yazır (adorner üçün).</summary>
        public void PushShapeUndo(ShapeElement sh, ShapeState before, ShapeState after)
        {
            Cur.Undo.Push(new UndoAction(() => sh.SetState(before), () => sh.SetState(after)));
            StateChanged?.Invoke();
        }

        /// <summary>Elementin ✚ tutacağı ilə köçürülməsini geri-al yığınına yazır.</summary>
        public void PushMoveUndo(UIElement el, Point before, Point after)
        {
            if (before == after) return;
            Cur.Undo.Push(new UndoAction(
                () => { InkCanvas.SetLeft(el, before.X); InkCanvas.SetTop(el, before.Y); },
                () => { InkCanvas.SetLeft(el, after.X); InkCanvas.SetTop(el, after.Y); }));
            StateChanged?.Invoke();
        }

        // ==================================================================
        // Fon
        // ==================================================================
        public void SetBackground(BgMode m)
        {
            var p = Cur;
            var old = p.Bg;
            if (old == m) return;
            p.Bg = m;
            if (m == BgMode.Transparent) ResetView();
            ApplyBackground();
            p.Undo.Push(new UndoAction(() => { p.Bg = old; if (p == Cur) ApplyBackground(); }, () => { p.Bg = m; if (p == Cur) ApplyBackground(); }));
            StateChanged?.Invoke();
        }

        /// <summary>İşləmə rejimində lövhə fonu müvəqqəti şəffaf olur ki, arxadakı ekran görünsün.</summary>
        public void SetSeeThrough(bool on) { _seeThrough = on; ApplyBackground(); }

        private void ApplyBackground()
        {
            _bgRect.Fill = _seeThrough ? null : MakeBackground(Cur.Bg, BgScale, BgColor);
        }

        /// <summary>Fon ölçüsü/rəngi dəyişəndən sonra yenidən çəkir.</summary>
        public void RefreshBackground() => ApplyBackground();

        // Fon rəngindən xətt/nöqtə rəngi (açıq fonda tünd, tünd fonda açıq)
        private static Color LineColorFor(Color bg, byte alpha)
        {
            double lum = (0.299 * bg.R + 0.587 * bg.G + 0.114 * bg.B) / 255;
            return lum < 0.5 ? Color.FromArgb(alpha, 255, 255, 255) : Color.FromArgb(alpha, 40, 90, 140);
        }

        public static Brush MakeBackground(BgMode m, double scale = 1.0, Color? baseColor = null)
        {
            if (m == BgMode.Transparent) return null;   // şəffaf rejim həmişə şəffafdır, fon rəngi tətbiq olunmur
            double sc = scale <= 0 ? 1 : scale;
            Brush fill = baseColor.HasValue ? Frozen(new SolidColorBrush(baseColor.Value)) : Brushes.White;
            switch (m)
            {
                case BgMode.White: return baseColor.HasValue ? fill : Brushes.White;
                case BgMode.Black: return Frozen(new SolidColorBrush(baseColor ?? Color.FromRgb(0x18, 0x18, 0x18)));
                case BgMode.Chalk: return Frozen(new SolidColorBrush(baseColor ?? Color.FromRgb(0x1E, 0x3A, 0x2F)));
                case BgMode.Grid: return Tile(25, 25, (dc, w, h) =>
                {
                    var lc = baseColor.HasValue ? LineColorFor(baseColor.Value, 150) : Color.FromRgb(0xBF, 0xDB, 0xF5);
                    var pen = new Pen(new SolidColorBrush(lc), 0.8);
                    dc.DrawRectangle(fill, null, new Rect(0, 0, w, h));
                    dc.DrawLine(pen, new Point(0, 0), new Point(w, 0));
                    dc.DrawLine(pen, new Point(0, 0), new Point(0, h));
                }, sc);
                case BgMode.Lined: return Tile(200, 32, (dc, w, h) =>
                {
                    var lc = baseColor.HasValue ? LineColorFor(baseColor.Value, 160) : Color.FromRgb(0x9C, 0xC9, 0xF0);
                    dc.DrawRectangle(fill, null, new Rect(0, 0, w, h));
                    dc.DrawLine(new Pen(new SolidColorBrush(lc), 1), new Point(0, h - 0.5), new Point(w, h - 0.5));
                }, sc);
                case BgMode.Dots: return Tile(25, 25, (dc, w, h) =>
                {
                    var lc = baseColor.HasValue ? LineColorFor(baseColor.Value, 170) : Color.FromRgb(0x9A, 0xA5, 0xB1);
                    dc.DrawRectangle(fill, null, new Rect(0, 0, w, h));
                    dc.DrawEllipse(new SolidColorBrush(lc), null, new Point(1.5, 1.5), 1.3, 1.3);
                }, sc);
                case BgMode.Mm:
                {
                    // Millimetrik kağız: 1 sm kafes, 5 mm və 1 mm xətləri
                    double cm = 96 / 2.54, mm = cm / 10;
                    return Tile(cm, cm, (dc, w, h) =>
                    {
                        dc.DrawRectangle(new SolidColorBrush(Color.FromRgb(0xFF, 0xFD, 0xF7)), null, new Rect(0, 0, w, h));
                        var p1 = new Pen(new SolidColorBrush(Color.FromArgb(64, 240, 140, 90)), 0.5);
                        var p5 = new Pen(new SolidColorBrush(Color.FromArgb(115, 240, 140, 90)), 0.8);
                        var p10 = new Pen(new SolidColorBrush(Color.FromArgb(190, 230, 110, 60)), 1.1);
                        for (int i = 0; i < 10; i++)
                        {
                            var pen = i == 0 ? p10 : i == 5 ? p5 : p1;
                            dc.DrawLine(pen, new Point(i * mm, 0), new Point(i * mm, h));
                            dc.DrawLine(pen, new Point(0, i * mm), new Point(w, i * mm));
                        }
                    }, sc);
                }
                case BgMode.Iso:
                {
                    double a = 28, hh = 2 * a * Math.Tan(Math.PI / 6);
                    return Tile(a, hh, (dc, w, h) =>
                    {
                        dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                        var pen = new Pen(new SolidColorBrush(Color.FromArgb(90, 90, 140, 200)), 0.8);
                        dc.DrawLine(pen, new Point(0, 0), new Point(0, h));
                        dc.DrawLine(pen, new Point(0, 0), new Point(w, h / 2));
                        dc.DrawLine(pen, new Point(0, h / 2), new Point(w, h));
                        dc.DrawLine(pen, new Point(0, h / 2), new Point(w, 0));
                        dc.DrawLine(pen, new Point(0, h), new Point(w, h / 2));
                    }, sc);
                }
                case BgMode.Staff: return Tile(200, 110, (dc, w, h) =>
                {
                    dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                    var pen = new Pen(new SolidColorBrush(Color.FromArgb(140, 40, 40, 40)), 1);
                    for (int k = 0; k < 5; k++) dc.DrawLine(pen, new Point(0, 30.5 + k * 10), new Point(w, 30.5 + k * 10));
                }, sc);
                case BgMode.Hand: return Tile(200, 72, (dc, w, h) =>
                {
                    dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                    var solid = new Pen(new SolidColorBrush(Color.FromArgb(140, 80, 130, 200)), 1);
                    var dash = new Pen(new SolidColorBrush(Color.FromArgb(115, 80, 130, 200)), 1) { DashStyle = new DashStyle(new double[] { 6, 5 }, 0) };
                    dc.DrawLine(solid, new Point(0, 14.5), new Point(w, 14.5));
                    dc.DrawLine(dash, new Point(0, 34.5), new Point(w, 34.5));
                    dc.DrawLine(solid, new Point(0, 54.5), new Point(w, 54.5));
                }, sc);
                default: return baseColor.HasValue ? fill : null;
            }
        }

        private static Brush Frozen(Brush b) { b.Freeze(); return b; }

        private static Brush Tile(double w, double h, Action<DrawingContext, double, double> draw, double scale = 1.0)
        {
            var dg = new DrawingGroup();
            using (var dc = dg.Open()) draw(dc, w, h);
            var b = new DrawingBrush(dg)
            {
                TileMode = TileMode.Tile,
                Viewport = new Rect(0, 0, w * scale, h * scale),
                ViewportUnits = BrushMappingMode.Absolute,
                Viewbox = new Rect(0, 0, w, h),
                ViewboxUnits = BrushMappingMode.Absolute,
                Stretch = Stretch.Fill
            };
            b.Freeze();
            return b;
        }

        // ==================================================================
        // Mətn və qeyd
        // ==================================================================
        public static bool IsNote(TextBox tb) => tb.Tag as string == "note";

        public TextBox CreateText(Point at, string text = "", double? fontSize = null, Color? color = null, bool focus = true)
        {
            var tb = new TextBox
            {
                Text = text,
                FontFamily = new FontFamily("Segoe UI"),
                FontSize = fontSize ?? (18 + Thickness * 2),
                FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush(color ?? Color),
                Background = Brushes.Transparent,
                BorderBrush = Brushes.DeepSkyBlue,
                BorderThickness = new Thickness(focus ? 1 : 0),
                AcceptsReturn = true,
                MinWidth = 40,
                Padding = new Thickness(2),
                CaretBrush = Brushes.DeepSkyBlue,
            };
            WireText(tb);
            AddElement(tb, at.X, at.Y);
            if (focus) FocusLater(tb);
            return tb;
        }

        public TextBox CreateNote(Point at, string text = "")
        {
            var tb = new TextBox
            {
                Tag = "note",
                Text = text,
                Width = 200,
                Height = 150,
                FontFamily = new FontFamily("Segoe UI"),
                FontSize = 15,
                Foreground = Brushes.Black,
                Background = new SolidColorBrush(Color.FromRgb(0xFF, 0xF4, 0x9C)),
                BorderBrush = new SolidColorBrush(Color.FromRgb(0xE0, 0xC2, 0x3C)),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(8),
                TextWrapping = TextWrapping.Wrap,
                AcceptsReturn = true,
                VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            };
            tb.Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 8, ShadowDepth = 2, Opacity = 0.35 };
            WireText(tb);
            AddElement(tb, at.X, at.Y);
            FocusLater(tb);
            return tb;
        }

        public void WireText(TextBox tb)
        {
            tb.GotKeyboardFocus += (s, e) => { if (!IsNote(tb)) tb.BorderThickness = new Thickness(1); };
            tb.LostKeyboardFocus += (s, e) =>
            {
                if (!IsNote(tb)) tb.BorderThickness = new Thickness(0);
                if (string.IsNullOrWhiteSpace(tb.Text) && Ink.Children.Contains(tb))
                {
                    Ink.Children.Remove(tb);
                    Cur.Undo.DiscardLastIfTag(tb);
                }
            };
        }

        private static void FocusLater(TextBox tb)
        {
            tb.Dispatcher.BeginInvoke(new Action(() => { tb.Focus(); Keyboard.Focus(tb); tb.SelectAll(); }),
                System.Windows.Threading.DispatcherPriority.Input);
        }

        public void AddImage(BitmapSource bmp, byte[] encoded, Rect at)
        {
            var img = new Image { Source = bmp, Stretch = Stretch.Fill, Width = at.Width, Height = at.Height, Tag = encoded };
            RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
            AddElement(img, at.X, at.Y);
            SetTool(Tool.Select);
            Ink.Select(new[] { img });
        }

        // ==================================================================
        // Siçan / qələm jestləri (fiqur, mətn, qeyd, əl yazısı sahəsi, pozan)
        // ==================================================================
        private bool _gesture;
        private Point _start;
        private ShapeElement _drawingShape;
        private Rectangle _ocrRect;

        /// <summary>
        /// "Özünü bərpa": qələm seçili olduğu halda InkCanvas hansısa səbəbdən (iki barmaq jesti,
        /// yarımçıq əməliyyat) yazmayan vəziyyətdə qalıbsa, toxunuşda dərhal düzəlt.
        /// </summary>
        public void EnsureInkReady()
        {
            if (_pinching && _touches.Count < 2) { _pinching = false; _touches.Clear(); }
            if (_drawingShape == null && _ocrRect == null && Ink.IsMouseCaptured && Tool != Tool.Shape && Tool != Tool.Ocr) Ink.ReleaseMouseCapture();
            var want = Tool switch
            {
                Tool.Pen or Tool.Marker => InkCanvasEditingMode.Ink,
                Tool.Eraser => EraseWholeStroke ? InkCanvasEditingMode.EraseByStroke : InkCanvasEditingMode.EraseByPoint,
                Tool.Select => InkCanvasEditingMode.Select,
                _ => InkCanvasEditingMode.None
            };
            if (!_pinching && Ink.EditingMode != want) { Ink.EditingMode = want; ApplyDrawingAttributes(); }
        }

        private void OnDown(object sender, MouseButtonEventArgs e)
        {
            if (PenOnly && e.StylusDevice?.TabletDevice?.Type == TabletDeviceType.Touch) { e.Handled = true; return; }
            var pt = e.GetPosition(Ink);

            // Üz rəngləmə rejimi: 3D fiqurun üzünə toxun → cari rəng
            if (FaceColorMode && Tool == Tool.Select)
            {
                var fsh = FindChild<ShapeElement>(e.OriginalSource as DependencyObject);
                if (fsh != null && fsh.Is3D)
                {
                    var fid = fsh.FaceAtLocal(e.GetPosition(fsh));
                    if (fid != null) { ChangeShape(fsh, s => s.SetFace(fid, Color), "face" + fid); StateChanged?.Invoke(); e.Handled = true; return; }
                }
            }

            // Seçmə rejimində mətnə iki dəfə klik → redaktə
            if (Tool == Tool.Select && e.ClickCount == 2)
            {
                var tb = FindChild<TextBox>(e.OriginalSource as DependencyObject);
                if (tb != null) { SetTool(Tool.Text); FocusLater(tb); e.Handled = true; return; }
            }

            switch (Tool)
            {
                case Tool.Eraser:
                case Tool.Pen:
                case Tool.Marker:
                case Tool.Select:
                    BeginGesture();
                    if (Tool == Tool.Pen || Tool == Tool.Marker) StartDrawTracking(pt);
                    if (Tool == Tool.Eraser) EraseElementsAt(pt);
                    break;

                case Tool.Text:
                    if (FindChild<TextBox>(e.OriginalSource as DependencyObject) != null) return; // mövcud mətni redaktə et
                    CreateText(pt);
                    e.Handled = true;
                    break;

                case Tool.Note:
                    if (FindChild<TextBox>(e.OriginalSource as DependencyObject) != null) return;
                    CreateNote(pt);
                    e.Handled = true;
                    break;

                case Tool.Shape when PendingShape != null:
                {
                    pt = GridSnap(pt);
                    _start = pt;
                    _drawingShape = new ShapeElement
                    {
                        Kind = PendingShape,
                        Icon = PendingShape == "İkon" ? PendingIcon : null,
                        StrokeColor = Color,
                        Thickness = Thickness,
                        Width = 1,
                        Height = 1,
                        Depth = 70,
                    };
                    if (PendingShape == "İkon" && PendingIcon != null && Icons.ById.TryGetValue(PendingIcon, out var icd) && icd.Liquid.Has)
                    {
                        _drawingShape.LiqLevel = icd.Liquid.Level;
                        _drawingShape.LiqColor = icd.Liquid.Color;
                    }
                    InkCanvas.SetLeft(_drawingShape, pt.X);
                    InkCanvas.SetTop(_drawingShape, pt.Y);
                    Ink.Children.Add(_drawingShape);
                    Ink.CaptureMouse();
                    e.Handled = true;
                    break;
                }

                case Tool.Ocr:
                    _start = pt;
                    _ocrRect = new Rectangle
                    {
                        Stroke = Brushes.SpringGreen,
                        StrokeThickness = 2,
                        StrokeDashArray = new DoubleCollection { 4, 3 },
                        Fill = new SolidColorBrush(Color.FromArgb(0x22, 0x00, 0xFF, 0x7F)),
                        Width = 0, Height = 0
                    };
                    Canvas.SetLeft(_ocrRect, pt.X); Canvas.SetTop(_ocrRect, pt.Y);
                    _overlayLayer.Children.Add(_ocrRect);
                    Ink.CaptureMouse();
                    e.Handled = true;
                    break;
            }
        }

        private void OnMove(object sender, MouseEventArgs e)
        {
            var pt = e.GetPosition(Ink);
            UpdatePenRing(pt);
            if (_drawingShape != null) pt = GridSnap(pt);
            if (_drawPts != null && e.LeftButton == MouseButtonState.Pressed) TrackDraw(pt);
            if (_drawingShape != null)
            {
                double w = Math.Abs(pt.X - _start.X), h = Math.Abs(pt.Y - _start.Y);
                InkCanvas.SetLeft(_drawingShape, Math.Min(pt.X, _start.X));
                InkCanvas.SetTop(_drawingShape, Math.Min(pt.Y, _start.Y));
                _drawingShape.Width = Math.Max(1, w);
                _drawingShape.Height = Math.Max(1, h);
                if (_drawingShape.IsLineLike)
                {
                    _drawingShape.FlipX = pt.X < _start.X;
                    _drawingShape.FlipY = pt.Y < _start.Y;
                }
                if (_drawingShape.Is3D) _drawingShape.Depth = Math.Max(15, Math.Round(w * 0.35));
                // Shift: bərabər tərəfli (kvadrat, çevrə, kub)
                if (Keyboard.Modifiers.HasFlag(ModifierKeys.Shift) && !_drawingShape.IsLineLike)
                {
                    double s = Math.Max(w, h);
                    _drawingShape.Width = _drawingShape.Height = Math.Max(1, s);
                }
                return;
            }
            if (_ocrRect != null)
            {
                Canvas.SetLeft(_ocrRect, Math.Min(pt.X, _start.X));
                Canvas.SetTop(_ocrRect, Math.Min(pt.Y, _start.Y));
                _ocrRect.Width = Math.Abs(pt.X - _start.X);
                _ocrRect.Height = Math.Abs(pt.Y - _start.Y);
                return;
            }
            if (Tool == Tool.Eraser && e.LeftButton == MouseButtonState.Pressed) EraseElementsAt(pt);
        }

        private void OnUp(object sender, MouseButtonEventArgs e)
        {
            if (_drawingShape != null)
            {
                var sh = _drawingShape;
                _drawingShape = null;
                if (Ink.IsMouseCaptured) Ink.ReleaseMouseCapture();
                Ink.Children.Remove(sh);
                if (sh.Width < 10 && sh.Height < 10)
                {
                    // Sadəcə klik: standart ölçü
                    sh.Width = sh.Kind == "Transportir" ? 260 : 170;
                    sh.Height = sh.Kind == "Transportir" ? 130 : sh.IsLineLike ? 1 : 140;
                    if (sh.IsLineLike) { sh.Height = 80; }
                }
                sh.Width = Math.Max(sh.IsLineLike ? 2 : 12, sh.Width);
                sh.Height = Math.Max(sh.IsLineLike ? 2 : 12, sh.Height);
                AddElement(sh, InkCanvas.GetLeft(sh), InkCanvas.GetTop(sh));
                SetTool(Tool.Select);
                Ink.Select(new UIElement[] { sh });
                e.Handled = true;
                return;
            }
            if (_ocrRect != null)
            {
                var r = new Rect(Canvas.GetLeft(_ocrRect), Canvas.GetTop(_ocrRect), _ocrRect.Width, _ocrRect.Height);
                _overlayLayer.Children.Remove(_ocrRect);
                _ocrRect = null;
                if (Ink.IsMouseCaptured) Ink.ReleaseMouseCapture();
                e.Handled = true;
                OcrRegionSelected?.Invoke(r.Width < 12 && r.Height < 12 ? (Rect?)null : r);
                return;
            }
            _holdTimer.Stop();
            // Qrup InkCanvas xətti əlavə etdikdən SONRA bağlanmalıdır (fırça əvəzlənməsi eyni addımda qalsın)
            EndGestureLater();
        }

        // ==================================================================
        // Xəttin emalı: lazer, düz xətt, fiqur tanıma, xüsusi fırçalar
        // ==================================================================
        private readonly System.Windows.Threading.DispatcherTimer _holdTimer;
        private List<Point> _drawPts;
        private Point _lastHoldPt;
        private bool _straight;
        private Line _straightPreview;

        private void StartDrawTracking(Point pt)
        {
            _drawPts = new List<Point> { pt };
            _lastHoldPt = pt;
            _straight = false;
            RemoveStraightPreview();
            if (HoldToLine && !(Tool == Tool.Pen && Brush == "laser")) { _holdTimer.Stop(); _holdTimer.Start(); }
        }

        private void TrackDraw(Point pt)
        {
            _drawPts.Add(pt);
            if (_straight && _straightPreview != null)
            {
                var end = ShapeRecognizer.SnapAngle(_drawPts[0], GridSnap(pt));
                _straightPreview.X2 = end.X; _straightPreview.Y2 = end.Y;
                return;
            }
            if ((pt - _lastHoldPt).Length > 4) { _lastHoldPt = pt; if (HoldToLine) { _holdTimer.Stop(); _holdTimer.Start(); } }
        }

        private void OnHold()
        {
            if (_drawPts == null || _straight || _drawPts.Count < 2) return;
            Point a = _drawPts[0], b = _drawPts[^1];
            double len = (b - a).Length;
            if (len < 30) return;
            double dev = 0;
            Vector d = b - a;
            foreach (var q in _drawPts)
            {
                double t = Math.Clamp(Vector.Multiply(q - a, d) / d.LengthSquared, 0, 1);
                dev = Math.Max(dev, (q - (a + d * t)).Length);
            }
            if (dev > Math.Max(14, 0.18 * len)) return; // dairə çəkərkən dayananda pozulmasın
            _straight = true;
            var ga = GridSnap(a);
            var gb = ShapeRecognizer.SnapAngle(ga, GridSnap(b));
            _drawPts[0] = ga;
            _straightPreview = new Line
            {
                X1 = ga.X, Y1 = ga.Y, X2 = gb.X, Y2 = gb.Y,
                Stroke = new SolidColorBrush(Color), StrokeThickness = Math.Max(2, Thickness),
                StrokeDashArray = new DoubleCollection { 2, 1.5 }, Opacity = 0.8
            };
            _overlayLayer.Children.Add(_straightPreview);
        }

        private void RemoveStraightPreview()
        {
            if (_straightPreview != null) { _overlayLayer.Children.Remove(_straightPreview); _straightPreview = null; }
        }

        public double GridStep()
        {
            if (!GridSnapEnabled) return 0;
            double sc = BgScale <= 0 ? 1 : BgScale;
            return (Cur.Bg switch
            {
                BgMode.Grid or BgMode.Dots => 25,
                BgMode.Mm => 96 / 2.54 / 2, // 5 mm
                BgMode.Iso => 28,
                _ => 0.0
            }) * sc;
        }

        public Point GridSnap(Point p)
        {
            double st = GridStep();
            return st <= 0 ? p : new Point(Math.Round(p.X / st) * st, Math.Round(p.Y / st) * st);
        }

        private void OnStrokeCollected(Stroke s)
        {
            _holdTimer.Stop();
            bool straight = _straight;
            var pts = _drawPts;
            _straight = false; _drawPts = null;
            RemoveStraightPreview();

            // Lazer: lövhəyə yazılmır, 1.5 saniyədə solur
            if (BrushKinds.IsLaser(s))
            {
                Ink.Strokes.Remove(s);
                var ls = new BrushStroke(s.StylusPoints.Clone(), s.DrawingAttributes.Clone());
                var pres = new InkPresenter { IsHitTestVisible = false };
                pres.Strokes.Add(ls);
                _overlayLayer.Children.Add(pres);
                var anim = new System.Windows.Media.Animation.DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(1500)) { BeginTime = TimeSpan.FromMilliseconds(300) };
                anim.Completed += (o, e) => _overlayLayer.Children.Remove(pres);
                pres.BeginAnimation(UIElement.OpacityProperty, anim);
                return;
            }

            StrokeCollectedHook?.Invoke(s); // xətkeşə yapışdırma

            if (straight && pts != null && pts.Count > 1)
            {
                var a = pts[0];
                var b = ShapeRecognizer.SnapAngle(a, GridSnap(pts[^1]));
                var da = s.DrawingAttributes.Clone(); da.FitToCurve = false;
                s.DrawingAttributes = da;
                s.StylusPoints = new StylusPointCollection { new StylusPoint(a.X, a.Y, 0.5f), new StylusPoint(b.X, b.Y, 0.5f) };
            }
            else if (Recognize && Tool == Tool.Pen && !s.DrawingAttributes.IsHighlighter)
            {
                var r = ShapeRecognizer.Recognize(s.StylusPoints.Select(p => p.ToPoint()).ToList());
                if (r != null)
                {
                    if (r.Kind == "line")
                    {
                        var b = ShapeRecognizer.SnapAngle(r.A, r.B);
                        var da = s.DrawingAttributes.Clone(); da.FitToCurve = false;
                        s.DrawingAttributes = da;
                        s.StylusPoints = new StylusPointCollection { new StylusPoint(r.A.X, r.A.Y, 0.5f), new StylusPoint(b.X, b.Y, 0.5f) };
                    }
                    else
                    {
                        var box = r.Box;
                        if (r.Kind == "ellipse" && Math.Abs(box.Width - box.Height) < 0.12 * Math.Max(box.Width, box.Height))
                        {
                            double dd = (box.Width + box.Height) / 2;
                            box = new Rect(box.X + (box.Width - dd) / 2, box.Y + (box.Height - dd) / 2, dd, dd);
                        }
                        var sh = new ShapeElement();
                        sh.SetState(new ShapeState
                        {
                            Kind = r.Kind == "ellipse" ? "Çevrə / Ellips" : r.Kind == "rect" ? "Düzbucaqlı" : "Çoxbucaqlı",
                            Width = Math.Max(10, box.Width), Height = Math.Max(10, box.Height), Depth = 70,
                            Color = Color.ToString(), Thickness = Math.Max(2, Thickness), Poly = r.Poly
                        });
                        Ink.Strokes.Remove(s);
                        AddElement(sh, box.X, box.Y);
                        return;
                    }
                }
            }

            // Xüsusi fırça: adi xətti xüsusi çəkilən xətlə əvəz et (eyni geri al addımında)
            string brush = BrushKinds.Of(s.DrawingAttributes);
            if (brush != "pen" && brush != "calli" && !(s is BrushStroke) && Ink.Strokes.Contains(s))
            {
                var bs = new BrushStroke(s.StylusPoints, s.DrawingAttributes);
                int idx = Ink.Strokes.IndexOf(s);
                Ink.Strokes.Remove(s);
                Ink.Strokes.Insert(Math.Min(idx, Ink.Strokes.Count), bs);
            }
        }


        private void BeginGesture()
        {
            if (_gesture) EndGesture(); // əvvəlki jest bitməyibsə (məs. qələm siqnalı itib) — bağla
            _gesture = true;
            Cur.Undo.BeginGroup();
        }

        /// <summary>Qələm qaldırılanda: xətt InkCanvas-a əlavə olunandan SONRA qrupu bağla.</summary>
        private void EndGestureLater() =>
            Ink.Dispatcher.BeginInvoke(new Action(EndGesture), System.Windows.Threading.DispatcherPriority.Input);

        private void EndGesture()
        {
            if (!_gesture) return;
            _gesture = false;
            Cur.Undo.EndGroup();
        }

        /// <summary>Pozan fiqur, mətn və şəkilləri də silir.</summary>
        private void EraseElementsAt(Point pt)
        {
            double r = Math.Max(5, Thickness * 2);
            var hits = new HashSet<UIElement>();
            VisualTreeHelper.HitTest(Ink, null, res =>
            {
                var child = DirectChild(res.VisualHit as DependencyObject);
                if (child != null) hits.Add(child);
                return HitTestResultBehavior.Continue;
            }, new GeometryHitTestParameters(new EllipseGeometry(pt, r, r)));
            // Qeyd kağızlarını yalnız "bütöv xətt" pozanı ilə silirik ki, təsadüfən itməsin
            var del = hits.Where(h => !(h is TextBox tb && IsNote(tb)) || EraseWholeStroke).ToList();
            if (del.Count > 0) RemoveElements(del);
        }

        private UIElement DirectChild(DependencyObject d)
        {
            while (d != null)
            {
                var parent = VisualTreeHelper.GetParent(d) ?? LogicalTreeHelper.GetParent(d);
                if (parent == Ink && d is UIElement u && Ink.Children.Contains(u)) return u;
                d = parent;
            }
            return null;
        }

        private T FindChild<T>(DependencyObject d) where T : class
        {
            var c = DirectChild(d);
            return c as T;
        }

        // ==================================================================
        // Görünüş: böyütmə, sürüşdürmə, sonsuz lövhə
        // ==================================================================
        public event Action ViewChanged;
        public double Zoom => _viewTf.Matrix.M11;
        public bool CanZoom => Cur.Bg != BgMode.Transparent;

        /// <summary>Lövhə pəncərəsindəki nöqtəni dünya (lövhə) koordinatına çevirir.</summary>
        public Point ScreenToWorld(Point p) { var m = _viewTf.Matrix; m.Invert(); return m.Transform(p); }
        public Point ViewCenter() => ScreenToWorld(new Point(Root.ActualWidth / 2, Root.ActualHeight / 2));
        public Size VisibleWorldSize() => new Size(Root.ActualWidth / Zoom, Root.ActualHeight / Zoom);

        private void SetView(Matrix m)
        {
            double s = Math.Clamp(m.M11, 0.25, 6);
            double vw = Math.Max(1, Root.ActualWidth), vh = Math.Max(1, Root.ActualHeight);
            double ox = Math.Clamp(m.OffsetX, Math.Min(0, vw - WorldW * s), 0);
            double oy = Math.Clamp(m.OffsetY, Math.Min(0, vh - WorldH * s), 0);
            var v = new Matrix(s, 0, 0, s, ox, oy);
            _viewTf.Matrix = v;
            Cur.View = v;
            ViewChanged?.Invoke();
        }

        public void ResetView() => SetView(Matrix.Identity);

        public bool ZoomAt(Point screenPt, double factor)
        {
            if (!CanZoom) return false;
            var m = _viewTf.Matrix;
            double s = Math.Clamp(m.M11 * factor, 0.25, 6), k = s / m.M11;
            m.ScaleAt(k, k, screenPt.X, screenPt.Y);
            SetView(m);
            return true;
        }

        public void ZoomCenter(double factor) => ZoomAt(new Point(Root.ActualWidth / 2, Root.ActualHeight / 2), factor);
        public bool ZoomCenter2(double factor) => ZoomAt(new Point(Root.ActualWidth / 2, Root.ActualHeight / 2), factor);

        public bool PanBy(double dx, double dy)
        {
            if (!CanZoom) return false;
            var m = _viewTf.Matrix;
            m.Translate(dx, dy);
            SetView(m);
            return true;
        }

        private void OnWheel(object sender, MouseWheelEventArgs e)
        {
            if (!CanZoom) return;
            if (Keyboard.Modifiers.HasFlag(ModifierKeys.Control)) ZoomAt(e.GetPosition(Root), e.Delta > 0 ? 1.15 : 1 / 1.15);
            else if (Keyboard.Modifiers.HasFlag(ModifierKeys.Shift)) PanBy(e.Delta, 0);
            else PanBy(0, e.Delta);
            e.Handled = true;
        }

        // Orta düymə (təkər) ilə dartmaq — sürüşdürmə
        private Point? _panFrom;
        private void OnPanDown(object sender, MouseButtonEventArgs e)
        {
            if (e.ChangedButton != MouseButton.Middle || !CanZoom) return;
            _panFrom = e.GetPosition(Root);
            Root.CaptureMouse();
            e.Handled = true;
        }
        private void OnPanMove(object sender, MouseEventArgs e)
        {
            if (_panFrom == null) return;
            var p = e.GetPosition(Root);
            PanBy(p.X - _panFrom.Value.X, p.Y - _panFrom.Value.Y);
            _panFrom = p;
        }
        private void OnPanUp(object sender, MouseButtonEventArgs e)
        {
            if (_panFrom == null || e.ChangedButton != MouseButton.Middle) return;
            _panFrom = null;
            Root.ReleaseMouseCapture();
        }

        // İki barmaqla böyütmə / sürüşdürmə (sensor ekran, smartbord)
        private readonly Dictionary<int, Point> _touches = new Dictionary<int, Point>();
        private bool _pinching;
        private double _pinchDist;
        private Point _pinchMid;
        private InkCanvasEditingMode _modeBeforePinch;
        private List<Stroke> _strokesBeforeTouch;

        private void OnTouchDown(object sender, TouchEventArgs e)
        {
            _touches[e.TouchDevice.Id] = e.GetTouchPoint(Root).Position;
            if (_touches.Count == 1) _strokesBeforeTouch = Ink.Strokes.ToList();
            if (_touches.Count == 2 && CanZoom && !_pinching)
            {
                _pinching = true;
                _modeBeforePinch = Ink.EditingMode;
                Ink.EditingMode = InkCanvasEditingMode.None;
                // Birinci barmaqla təsadüfən başlamış xətti sil
                if (_strokesBeforeTouch != null)
                {
                    var extra = Ink.Strokes.Where(st => !_strokesBeforeTouch.Contains(st)).ToList();
                    if (extra.Count > 0) Ink.Strokes.Remove(new StrokeCollection(extra));
                }
                var pts = _touches.Values.ToList();
                _pinchDist = Math.Max(1, (pts[0] - pts[1]).Length);
                _pinchMid = new Point((pts[0].X + pts[1].X) / 2, (pts[0].Y + pts[1].Y) / 2);
            }
            if (_pinching) e.Handled = true;
        }

        private void OnTouchMove(object sender, TouchEventArgs e)
        {
            if (!_touches.ContainsKey(e.TouchDevice.Id)) return;
            _touches[e.TouchDevice.Id] = e.GetTouchPoint(Root).Position;
            if (!_pinching || _touches.Count < 2) return;
            var pts = _touches.Values.Take(2).ToList();
            double d = Math.Max(1, (pts[0] - pts[1]).Length);
            var mid = new Point((pts[0].X + pts[1].X) / 2, (pts[0].Y + pts[1].Y) / 2);
            var m = _viewTf.Matrix;
            m.Translate(mid.X - _pinchMid.X, mid.Y - _pinchMid.Y);
            double s = Math.Clamp(m.M11 * d / _pinchDist, 0.25, 6), k = s / m.M11;
            m.ScaleAt(k, k, mid.X, mid.Y);
            SetView(m);
            _pinchDist = d; _pinchMid = mid;
            e.Handled = true;
        }

        private void OnTouchLost(object sender, TouchEventArgs e) => OnTouchUp(sender, e);

        private void OnTouchUp(object sender, TouchEventArgs e)
        {
            _touches.Remove(e.TouchDevice.Id);
            if (_pinching && _touches.Count == 0)
            {
                _pinching = false;
                Ink.EditingMode = _modeBeforePinch;
                e.Handled = true;
            }
        }

        // Qələmin yerini göstərən halqa
        private Canvas _penRing;
        private Ellipse _ringOuter, _ringInner, _ringDot;

        private void BuildPenRing()
        {
            _ringOuter = new Ellipse { Stroke = new SolidColorBrush(Color.FromArgb(230, 255, 255, 255)) };
            _ringInner = new Ellipse();
            _ringDot = new Ellipse();
            _penRing = new Canvas { IsHitTestVisible = false, Visibility = Visibility.Collapsed };
            _penRing.Children.Add(_ringOuter); _penRing.Children.Add(_ringInner); _penRing.Children.Add(_ringDot);
            _overlayLayer.Children.Add(_penRing);
        }

        private void UpdatePenRing(Point p)
        {
            if (Tool != Tool.Pen && Tool != Tool.Marker) { _penRing.Visibility = Visibility.Collapsed; return; }
            double z = Zoom, lw = 1.5 / z;
            double w, h;
            if (Tool == Tool.Marker) { w = Thickness * 2.2; h = Thickness * 5; }
            else { w = h = Brush == "brush" ? Thickness * 2.4 : Brush == "calli" ? Thickness * 3.2 : Brush == "neon" || Brush == "laser" ? Thickness * 1.3 : Thickness; }
            w = Math.Max(w, 6 / z); h = Math.Max(h, 6 / z);
            var col = new SolidColorBrush(Color);
            _ringInner.Stroke = col; _ringInner.StrokeThickness = lw;
            _ringInner.Width = w; _ringInner.Height = h;
            _ringOuter.StrokeThickness = lw; _ringOuter.Width = w + 4 / z; _ringOuter.Height = h + 4 / z;
            _ringDot.Fill = col; _ringDot.Width = _ringDot.Height = 3.2 / z;
            Canvas.SetLeft(_ringInner, -w / 2); Canvas.SetTop(_ringInner, -h / 2);
            Canvas.SetLeft(_ringOuter, -w / 2 - 2 / z); Canvas.SetTop(_ringOuter, -h / 2 - 2 / z);
            Canvas.SetLeft(_ringDot, -1.6 / z); Canvas.SetTop(_ringDot, -1.6 / z);
            Canvas.SetLeft(_penRing, p.X); Canvas.SetTop(_penRing, p.Y);
            _penRing.Visibility = Visibility.Visible;
        }

        // ==================================================================
        // Şəkil kimi çıxarmaq
        // ==================================================================
        /// <summary>Cari səhifəni şəkil kimi çəkir (fonla birlikdə). scale = piksel/DIP.</summary>
        public BitmapSource RenderPage(double scale, Brush forceBackground = null, ImageSource under = null)
        {
            Ink.Select(new StrokeCollection());
            Root.UpdateLayout();
            double w = Math.Max(1, Root.ActualWidth), h = Math.Max(1, Root.ActualHeight);
            var rtb = new RenderTargetBitmap((int)Math.Round(w * scale), (int)Math.Round(h * scale), 96 * scale, 96 * scale, PixelFormats.Pbgra32);
            var dv = new DrawingVisual();
            using (var dc = dv.RenderOpen())
            {
                if (under != null) dc.DrawImage(under, new Rect(0, 0, w, h));
                if (forceBackground != null && under == null) dc.DrawRectangle(forceBackground, null, new Rect(0, 0, w, h));
                bool hidden = _penRing.Visibility == Visibility.Visible;
                _penRing.Visibility = Visibility.Collapsed;
                Root.UpdateLayout();
                dc.DrawRectangle(new VisualBrush(Root) { Stretch = Stretch.None, AlignmentX = AlignmentX.Left, AlignmentY = AlignmentY.Top }, null, new Rect(0, 0, w, h));
                if (hidden) _penRing.Visibility = Visibility.Visible;
            }
            rtb.Render(dv);
            rtb.Freeze();
            return rtb;
        }
    }
}
