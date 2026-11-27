using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

namespace PenSync
{
    public enum Tool { Select, Pen, Marker, Eraser, Text, Note, Shape, Ocr }

    public enum BgMode { Transparent, White, Black, Chalk, Grid, Lined, Dots }

    public sealed class Page
    {
        public readonly StrokeCollection Strokes = new StrokeCollection();
        public List<UIElement> Elements = new List<UIElement>();
        public BgMode Bg = BgMode.Transparent;
        public readonly UndoManager Undo = new UndoManager();
        /// <summary>Səhifə zolağı üçün kiçik şəkil (yalnız dəyişəndə yenidən çəkilir).</summary>
        public BitmapSource Thumb;
        public bool ThumbDirty = true;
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
        public readonly List<Page> Pages = new List<Page>();
        public int Index { get; private set; }
        public Page Cur => Pages[Index];

        public Tool Tool { get; private set; } = Tool.Pen;
        public string PendingShape { get; private set; }
        public bool EraseWholeStroke { get; set; }
        public Color Color { get; private set; } = Colors.Red;
        public double Thickness { get; private set; } = 4;
        public bool PenOnly { get; set; }
        private bool _seeThrough;

        /// <summary>Yeni xətt yığılanda çağırılır (xətkeşə yapışdırma üçün).</summary>
        public Action<Stroke> StrokeCollectedHook;
        /// <summary>Əl yazısı sahəsi seçildi (null = bütün lövhə).</summary>
        public event Action<Rect?> OcrRegionSelected;
        public event Action StateChanged;        // geri al / səhifə / alət dəyişdi
        public event Action SelectionChanged;

        public Board()
        {
            Root = new Grid();
            _bgRect = new Rectangle { IsHitTestVisible = false };
            Ink = new InkCanvas
            {
                Background = new SolidColorBrush(Color.FromArgb(1, 255, 255, 255)),
                UseCustomCursor = false,
                ClipToBounds = true,
                MoveEnabled = true,
                ResizeEnabled = true,
            };
            _overlayLayer = new Canvas { IsHitTestVisible = false };
            Root.Children.Add(_bgRect);
            Root.Children.Add(Ink);
            Root.Children.Add(_overlayLayer);

            Ink.StrokeCollected += (s, e) =>
            {
                try { StrokeCollectedHook?.Invoke(e.Stroke); } catch (Exception ex) { Log.Error("StrokeHook", ex); }
            };

            Ink.AddHandler(UIElement.PreviewMouseLeftButtonDownEvent, new MouseButtonEventHandler(OnDown), true);
            Ink.AddHandler(UIElement.PreviewMouseMoveEvent, new MouseEventHandler(OnMove), true);
            Ink.AddHandler(UIElement.PreviewMouseLeftButtonUpEvent, new MouseButtonEventHandler(OnUp), true);
            Ink.LostMouseCapture += (s, e) => EndGesture();
            Ink.AddHandler(UIElement.PreviewStylusUpEvent, new StylusEventHandler((s, e) => EndGestureLater()), true);
            Ink.AddHandler(UIElement.PreviewTouchUpEvent, new EventHandler<TouchEventArgs>((s, e) => EndGestureLater()), true);
            Ink.PreviewStylusDown += (s, e) =>
            {
                if (PenOnly && e.StylusDevice?.TabletDevice?.Type == TabletDeviceType.Touch) { e.Handled = true; return; }
                BeginGesture();
            };

            Ink.SelectionMoving += (s, e) => BeginSelectionTransform();
            Ink.SelectionResizing += (s, e) => BeginSelectionTransform();
            Ink.SelectionMoved += (s, e) => EndSelectionTransform();
            Ink.SelectionResized += (s, e) => EndSelectionTransform();
            Ink.SelectionChanged += (s, e) => SelectionChanged?.Invoke();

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
                dc.DrawRectangle(MakeBackground(Cur.Bg) ?? Brushes.White, null, new Rect(0, 0, w, h));
                dc.PushTransform(new ScaleTransform(k, k));
                dc.DrawRectangle(new VisualBrush(Ink) { Stretch = Stretch.None, AlignmentX = AlignmentX.Left, AlignmentY = AlignmentY.Top }, null, new Rect(0, 0, rw, rh));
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
        public void SetTool(Tool t, string shapeKind = null)
        {
            Tool = t;
            PendingShape = t == Tool.Shape ? shapeKind : null;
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
            Ink.Cursor = t switch
            {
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

        public void SetThickness(double t)
        {
            Thickness = Math.Max(1, Math.Min(40, t));
            ApplyDrawingAttributes();
            ApplyToSelection(thickness: Thickness);
        }

        private void ApplyDrawingAttributes()
        {
            var da = new DrawingAttributes
            {
                Color = Color,
                FitToCurve = true,
                IgnorePressure = false,
                StylusTip = StylusTip.Ellipse,
                Width = Thickness,
                Height = Thickness,
            };
            if (Tool == Tool.Marker)
            {
                da.IsHighlighter = true;
                da.StylusTip = StylusTip.Rectangle;
                da.Width = Thickness * 2.2;
                da.Height = Thickness * 5;
                da.IgnorePressure = true;
            }
            Ink.DefaultDrawingAttributes = da;
            double es = Math.Max(10, Thickness * 4);
            Ink.EraserShape = new EllipseStylusShape(es, es);
            if (Tool == Tool.Eraser)
                Ink.EditingMode = EraseWholeStroke ? InkCanvasEditingMode.EraseByStroke : InkCanvasEditingMode.EraseByPoint;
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

        // ==================================================================
        // Fon
        // ==================================================================
        public void SetBackground(BgMode m)
        {
            var p = Cur;
            var old = p.Bg;
            if (old == m) return;
            p.Bg = m;
            ApplyBackground();
            p.Undo.Push(new UndoAction(() => { p.Bg = old; if (p == Cur) ApplyBackground(); }, () => { p.Bg = m; if (p == Cur) ApplyBackground(); }));
            StateChanged?.Invoke();
        }

        /// <summary>İşləmə rejimində lövhə fonu müvəqqəti şəffaf olur ki, arxadakı ekran görünsün.</summary>
        public void SetSeeThrough(bool on) { _seeThrough = on; ApplyBackground(); }

        private void ApplyBackground()
        {
            _bgRect.Fill = _seeThrough ? null : MakeBackground(Cur.Bg);
        }

        public static Brush MakeBackground(BgMode m)
        {
            switch (m)
            {
                case BgMode.White: return Brushes.White;
                case BgMode.Black: return Frozen(new SolidColorBrush(Color.FromRgb(0x18, 0x18, 0x18)));
                case BgMode.Chalk: return Frozen(new SolidColorBrush(Color.FromRgb(0x1E, 0x3A, 0x2F)));
                case BgMode.Grid: return Tile(25, 25, (dc, w, h) =>
                {
                    var pen = new Pen(new SolidColorBrush(Color.FromRgb(0xBF, 0xDB, 0xF5)), 0.8);
                    dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                    dc.DrawLine(pen, new Point(0, 0), new Point(w, 0));
                    dc.DrawLine(pen, new Point(0, 0), new Point(0, h));
                });
                case BgMode.Lined: return Tile(200, 32, (dc, w, h) =>
                {
                    dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                    dc.DrawLine(new Pen(new SolidColorBrush(Color.FromRgb(0x9C, 0xC9, 0xF0)), 1), new Point(0, h - 0.5), new Point(w, h - 0.5));
                });
                case BgMode.Dots: return Tile(25, 25, (dc, w, h) =>
                {
                    dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, w, h));
                    dc.DrawEllipse(new SolidColorBrush(Color.FromRgb(0x9A, 0xA5, 0xB1)), null, new Point(1.5, 1.5), 1.3, 1.3);
                });
                default: return null;
            }
        }

        private static Brush Frozen(Brush b) { b.Freeze(); return b; }

        private static Brush Tile(double w, double h, Action<DrawingContext, double, double> draw)
        {
            var dg = new DrawingGroup();
            using (var dc = dg.Open()) draw(dc, w, h);
            var b = new DrawingBrush(dg)
            {
                TileMode = TileMode.Tile,
                Viewport = new Rect(0, 0, w, h),
                ViewportUnits = BrushMappingMode.Absolute,
                Viewbox = new Rect(0, 0, w, h),
                ViewboxUnits = BrushMappingMode.Absolute,
                Stretch = Stretch.None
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

        private void OnDown(object sender, MouseButtonEventArgs e)
        {
            if (PenOnly && e.StylusDevice?.TabletDevice?.Type == TabletDeviceType.Touch) { e.Handled = true; return; }
            var pt = e.GetPosition(Ink);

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
                    _start = pt;
                    _drawingShape = new ShapeElement
                    {
                        Kind = PendingShape,
                        StrokeColor = Color,
                        Thickness = Thickness,
                        Width = 1,
                        Height = 1,
                        Depth = 70,
                    };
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
            EndGesture();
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
                var bg = forceBackground ?? MakeBackground(Cur.Bg);
                if (bg != null && under == null) dc.DrawRectangle(bg, null, new Rect(0, 0, w, h));
                dc.DrawRectangle(new VisualBrush(Ink) { Stretch = Stretch.None, AlignmentX = AlignmentX.Left, AlignmentY = AlignmentY.Top }, null, new Rect(0, 0, w, h));
            }
            rtb.Render(dv);
            rtb.Freeze();
            return rtb;
        }
    }
}
