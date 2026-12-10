using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>Fiqurun saxlanıla bilən vəziyyəti (geri al və layihə faylı üçün).</summary>
    public sealed class ShapeState
    {
        public string Kind { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
        public double Depth { get; set; }
        public double Rotate { get; set; }
        public double Skew { get; set; }
        public string Color { get; set; }
        public double Thickness { get; set; }
        public bool FlipX { get; set; }
        public bool FlipY { get; set; }
        public bool Filled { get; set; }
        public double[] Poly { get; set; }
        public string Expr { get; set; }
        public string Time { get; set; }
        public double XRange { get; set; }
        public Dictionary<string, string> Faces { get; set; }
        public string[] Marks { get; set; }
        public double Yaw { get; set; }
        public double Pitch { get; set; }
        public string Icon { get; set; }
        public double? LiqLevel { get; set; }
        public string LiqColor { get; set; }
    }

    /// <summary>
    /// Parametrik 2D / 3D həndəsi fiqur. Ölçüsü elementin Width/Height-i ilə idarə olunur,
    /// ona görə lövhədə seçib künclərindən dartmaq birbaşa işləyir. Daxili bucaqlar avtomatik hesablanır.
    /// </summary>
    public sealed partial class ShapeElement : FrameworkElement
    {
        public static readonly string[] Kinds2D =
        {
            "Düz xətt", "Ox (vektor)", "İkitərəfli ox", "Düzbucaqlı", "Çevrə / Ellips", "Üçbucaq",
            "Düzbucaqlı üçbucaq", "Paraleloqram", "Trapesiya", "Romb", "Beşbucaqlı", "Altıbucaqlı",
            "Koordinat (XY)", "Transportir", "Ölçü xətti", "Saat siferblatı"
        };
        public static readonly string[] Kinds3D =
        {
            "3D Kub / Paralelepiped", "3D Silindr", "3D Piramida", "3D Konus", "3D Sfera", "3D Üçbucaqlı prizma"
        };

        /// <summary>Bütün fiqurlarda bucaqlar göstərilsin?</summary>
        public static bool AnglesVisible = true;

        private string _kind = "Düzbucaqlı";
        private double _depth = 70, _rotate, _skew, _thickness = 4;
        private bool _flipX, _flipY, _filled;
        private Dictionary<string, Color> _faces = new Dictionary<string, Color>();
        private List<string> _marks = new List<string>();
        private double[] _poly;
        private string _expr = "x^2 - 3", _time = "10:10";
        private string _icon;
        private double? _liqLevel;
        private string _liqColor;
        private double _xRange = 10;
        public string Icon { get => _icon; set { _icon = value; InvalidateVisual(); } }
        public double? LiqLevel { get => _liqLevel; set { _liqLevel = value; InvalidateVisual(); } }
        public string LiqColor { get => _liqColor; set { _liqColor = value; InvalidateVisual(); } }
        public double[] Poly { get => _poly; set { _poly = value; InvalidateVisual(); } }
        public string Expr { get => _expr; set { _expr = value; InvalidateVisual(); } }
        public string Time { get => _time; set { _time = value; InvalidateVisual(); } }
        public double XRange { get => _xRange; set { _xRange = Math.Max(1, value); InvalidateVisual(); } }
        private Color _color = Colors.Red;

        public string Kind { get => _kind; set { _kind = value; InvalidateVisual(); } }
        public double Depth { get => _depth; set { _depth = Math.Max(5, value); InvalidateVisual(); } }
        public double Rotate { get => _rotate; set { _rotate = value; InvalidateVisual(); } }
        public double Skew { get => _skew; set { _skew = value; InvalidateVisual(); } }
        public double Thickness { get => _thickness; set { _thickness = Math.Max(1, value); InvalidateVisual(); } }
        public bool FlipX { get => _flipX; set { _flipX = value; InvalidateVisual(); } }
        public bool FlipY { get => _flipY; set { _flipY = value; InvalidateVisual(); } }
        public bool Filled { get => _filled; set { _filled = value; InvalidateVisual(); } }
        public Color StrokeColor { get => _color; set { _color = value; InvalidateVisual(); } }
        public IReadOnlyList<string> Marks => _marks;
        /// <summary>3D üzün rəngini dəyişir (eyni rənglə yenidən toxunsa təmizlənir). true = üz tapıldı.</summary>
        public void SetFace(string id, Color c)
        {
            if (_faces.TryGetValue(id, out var cur) && cur == c) _faces.Remove(id);
            else _faces[id] = c;
            InvalidateVisual();
        }
        public void ToggleMark(string id)
        {
            if (_marks.Contains(id)) _marks.Remove(id); else _marks.Add(id);
            InvalidateVisual();
        }
        public bool HasMark(string id) => _marks.Contains(id);

        public bool Is3D => _kind.StartsWith("3D", StringComparison.Ordinal);
        public bool IsLineLike => _kind == "Düz xətt" || _kind == "Ox (vektor)" || _kind == "İkitərəfli ox" || _kind == "Ölçü xətti";

        public ShapeElement()
        {
            SnapsToDevicePixels = false;
            ClipToBounds = false;
        }

        public ShapeState GetState() => new ShapeState
        {
            Kind = _kind, Width = Width, Height = Height, Depth = _depth, Rotate = _rotate, Skew = _skew,
            Color = _color.ToString(CultureInfo.InvariantCulture), Thickness = _thickness, FlipX = _flipX, FlipY = _flipY, Filled = _filled,
            Poly = _poly, Expr = _expr, Time = _time, XRange = _xRange,
            Faces = _faces.Count == 0 ? null : _faces.ToDictionary(kv => kv.Key, kv => kv.Value.ToString(CultureInfo.InvariantCulture)),
            Marks = _marks.Count == 0 ? null : _marks.ToArray(),
            Yaw = _yaw, Pitch = _pitch, Icon = _icon, LiqLevel = _liqLevel, LiqColor = _liqColor
        };

        public void SetState(ShapeState s)
        {
            _kind = s.Kind; Width = s.Width; Height = s.Height; _depth = s.Depth; _rotate = s.Rotate; _skew = s.Skew;
            try { _color = (Color)ColorConverter.ConvertFromString(s.Color); } catch { _color = Colors.Red; }
            _thickness = s.Thickness; _flipX = s.FlipX; _flipY = s.FlipY; _filled = s.Filled;
            _poly = s.Poly; if (s.Expr != null) _expr = s.Expr; if (s.Time != null) _time = s.Time; if (s.XRange > 0) _xRange = s.XRange;
            _faces = new Dictionary<string, Color>();
            if (s.Faces != null) foreach (var kv in s.Faces) { try { _faces[kv.Key] = (Color)ColorConverter.ConvertFromString(kv.Value); } catch { } }
            _marks = s.Marks != null ? new List<string>(s.Marks) : new List<string>();
            _yaw = Norm(s.Yaw); _pitch = Norm(s.Pitch); _icon = s.Icon; _liqLevel = s.LiqLevel; _liqColor = s.LiqColor;
            InvalidateVisual();
        }

        protected override Size MeasureOverride(Size availableSize)
        {
            double w = double.IsNaN(Width) ? 100 : Width, h = double.IsNaN(Height) ? 100 : Height;
            return new Size(w, h);
        }

        // ------------------------------------------------------------------
        private DrawingContext _dc;
        private Pen _pen, _dashPen, _thinDash, _markPen;
        private Brush _fill;
        private Matrix _skewM;
        private double _ppd = 1;

        private Point P(double x, double y) => _skewM.Transform(new Point(x, y));

        protected override void OnRender(DrawingContext dc)
        {
            double W = Math.Max(4, ActualWidth), H = Math.Max(4, ActualHeight);
            _dc = dc;
            _ppd = VisualTreeHelper.GetDpi(this).PixelsPerDip;

            var brush = new SolidColorBrush(_color); brush.Freeze();
            _pen = new Pen(brush, _thickness) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round }; _pen.Freeze();
            _dashPen = new Pen(brush, _thickness) { DashStyle = new DashStyle(new double[] { 2, 2 }, 0), StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round }; _dashPen.Freeze();
            var light = new SolidColorBrush(Color.FromArgb(170, _color.R, _color.G, _color.B)); light.Freeze();
            _thinDash = new Pen(light, 1.2) { DashStyle = new DashStyle(new double[] { 4, 4 }, 0) }; _thinDash.Freeze();
            _markPen = new Pen(light, 1.5); _markPen.Freeze();
            _fill = null;
            if (_filled) { _fill = new SolidColorBrush(Color.FromArgb(60, _color.R, _color.G, _color.B)); _fill.Freeze(); }

            // Görünməz, lakin klik tutan fon (seçmək və sürüşdürmək üçün)
            dc.DrawRectangle(Brushes.Transparent, null, new Rect(0, 0, W, H));

            var center = new Point(W / 2, H / 2);
            bool rotated = Math.Abs(_rotate) > 0.01;
            if (rotated) dc.PushTransform(new RotateTransform(_rotate, center.X, center.Y));

            // Əyilim (skew): çoxbucaqlı fiqurlarda nöqtələrə riyazi tətbiq olunur ki, bucaqlar DÜZGÜN hesablansın
            _skewM = Matrix.Identity;
            bool curved = IsCurved;
            bool skewPushed = false;
            if (Math.Abs(_skew) > 0.01)
            {
                var sk = new SkewTransform(_skew, 0, center.X, center.Y);
                if (curved) { dc.PushTransform(sk); skewPushed = true; }
                else _skewM = sk.Value;
            }

            try { Draw(W, H, curved && Math.Abs(_skew) > 0.01); }
            catch (Exception ex) { Log.Error("ShapeElement.Draw", ex); }

            if (skewPushed) dc.Pop();
            if (rotated) dc.Pop();
            _dc = null;
        }

        private bool IsCurved => _kind is "Çevrə / Ellips" or "3D Silindr" or "3D Konus" or "3D Sfera" or "Transportir" or "Saat siferblatı" or "Funksiya qrafiki";

        private void Draw(double W, double H, bool suppressAngles)
        {
            bool angles = AnglesVisible && !suppressAngles;
            // 3D fiqur fəzada fırladılıbsa — həqiqi 3D model ilə çəkilir
            if (Is3DView) { Draw3D(W, H); return; }
            if (_kind == "İkon") { DrawIcon(W, H); return; }
            double d = _depth;
            double dx = Math.Min(d * 0.707, W * 0.6), dy = Math.Min(d * 0.5, H * 0.6);

            switch (_kind)
            {
                case "Düz xətt":
                case "Ox (vektor)":
                case "İkitərəfli ox":
                {
                    var a = P(_flipX ? W : 0, _flipY ? H : 0);
                    var b = P(_flipX ? 0 : W, _flipY ? 0 : H);
                    Line(a, b);
                    if (_kind != "Düz xətt") ArrowHead(a, b);
                    if (_kind == "İkitərəfli ox") ArrowHead(b, a);
                    if (angles && (Math.Abs(b.X - a.X) > 15 && Math.Abs(b.Y - a.Y) > 8))
                    {
                        var r = new Point(b.X, a.Y);
                        _dc.DrawLine(_thinDash, a, r);
                        AngleMark(r, a, b);
                    }
                    break;
                }
                case "Düzbucaqlı":
                    Polygon(angles, P(0, 0), P(W, 0), P(W, H), P(0, H));
                    break;
                case "Çoxbucaqlı":
                {
                    if (_poly == null || _poly.Length < 6) break;
                    var pts = new Point[_poly.Length / 2];
                    for (int i = 0; i < pts.Length; i++) pts[i] = P(_poly[i * 2] * W, _poly[i * 2 + 1] * H);
                    Polygon(angles, pts);
                    break;
                }
                case "Ölçü xətti":
                {
                    var a = P(_flipX ? W : 0, _flipY ? H : 0);
                    var b = P(_flipX ? 0 : W, _flipY ? 0 : H);
                    Vector u = b - a;
                    double len = u.Length;
                    if (len < 2) break;
                    u /= len;
                    var nrm = new Vector(-u.Y, u.X);
                    double e = 10 + _thickness;
                    var thin = new Pen(_pen.Brush, Math.Max(1, _thickness * 0.7)); thin.Freeze();
                    _dc.DrawLine(thin, a + nrm * e, a - nrm * e);
                    _dc.DrawLine(thin, b + nrm * e, b - nrm * e);
                    Line(a, b); ArrowHead(a, b); ArrowHead(b, a);
                    double cm = len / (96 / 2.54);
                    string txt = cm >= 100 ? (cm / 100).ToString("0.00", CultureInfo.InvariantCulture) + " m" : cm.ToString("0.0", CultureInfo.InvariantCulture) + " sm";
                    double ang = Math.Atan2(u.Y, u.X) * 180 / Math.PI;
                    if (ang > 90 || ang < -90) ang += 180;
                    var mid = new Point((a.X + b.X) / 2, (a.Y + b.Y) / 2);
                    var ft = new FormattedText(txt, CultureInfo.InvariantCulture, FlowDirection.LeftToRight, BadgeFace, Math.Max(12, 10 + _thickness), _pen.Brush, _ppd);
                    _dc.PushTransform(new RotateTransform(ang, mid.X, mid.Y));
                    _dc.DrawRectangle(LabelBg, null, new Rect(mid.X - ft.Width / 2 - 4, mid.Y - ft.Height - 6 - _thickness, ft.Width + 8, ft.Height + 2));
                    _dc.DrawText(ft, new Point(mid.X - ft.Width / 2, mid.Y - ft.Height - 5 - _thickness));
                    _dc.Pop();
                    break;
                }
                case "Saat siferblatı":
                {
                    double r = Math.Min(W, H) / 2;
                    var c = new Point(W / 2, H / 2);
                    _dc.DrawEllipse(_fill ?? LabelBg, _pen, c, r, r);
                    for (int m = 0; m < 60; m++)
                    {
                        double a = m * Math.PI / 30, l = m % 5 == 0 ? 0.12 : 0.05;
                        var tp = new Pen(_pen.Brush, m % 5 == 0 ? 2.5 : 1); tp.Freeze();
                        _dc.DrawLine(tp, new Point(c.X + Math.Sin(a) * r * (1 - l), c.Y - Math.Cos(a) * r * (1 - l)), new Point(c.X + Math.Sin(a) * r * 0.97, c.Y - Math.Cos(a) * r * 0.97));
                    }
                    for (int hh = 1; hh <= 12; hh++)
                    {
                        double a = hh * Math.PI / 6;
                        var ft = new FormattedText(hh.ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture, FlowDirection.LeftToRight, BadgeFace, Math.Max(10, r * 0.16), _pen.Brush, _ppd);
                        _dc.DrawText(ft, new Point(c.X + Math.Sin(a) * r * 0.74 - ft.Width / 2, c.Y - Math.Cos(a) * r * 0.74 - ft.Height / 2));
                    }
                    var parts = (_time ?? "10:10").Split(':');
                    int.TryParse(parts[0], out int hr); int mn = 0; if (parts.Length > 1) int.TryParse(parts[1], out mn);
                    double ha = ((hr % 12) + mn / 60.0) * Math.PI / 6, ma = mn * Math.PI / 30;
                    var hp = new Pen(_pen.Brush, Math.Max(3, r * 0.06)) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round }; hp.Freeze();
                    var mp = new Pen(_pen.Brush, Math.Max(2, r * 0.035)) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round }; mp.Freeze();
                    _dc.DrawLine(hp, c, new Point(c.X + Math.Sin(ha) * r * 0.5, c.Y - Math.Cos(ha) * r * 0.5));
                    _dc.DrawLine(mp, c, new Point(c.X + Math.Sin(ma) * r * 0.8, c.Y - Math.Cos(ma) * r * 0.8));
                    _dc.DrawEllipse(_pen.Brush, null, c, Math.Max(3, r * 0.05), Math.Max(3, r * 0.05));
                    break;
                }
                case "Funksiya qrafiki":
                    DrawGraph(W, H);
                    break;
                case "Üçbucaq":
                    Polygon(angles, P(W / 2, 0), P(0, H), P(W, H));
                    break;
                case "Düzbucaqlı üçbucaq":
                    Polygon(angles, P(0, 0), P(0, H), P(W, H));
                    break;
                case "Paraleloqram":
                {
                    double o = W * 0.25;
                    Polygon(angles, P(o, 0), P(W, 0), P(W - o, H), P(0, H));
                    break;
                }
                case "Trapesiya":
                {
                    double o = W * 0.22;
                    Polygon(angles, P(o, 0), P(W - o, 0), P(W, H), P(0, H));
                    break;
                }
                case "Romb":
                    Polygon(angles, P(W / 2, 0), P(W, H / 2), P(W / 2, H), P(0, H / 2));
                    break;
                case "Beşbucaqlı":
                case "Altıbucaqlı":
                {
                    int n = _kind == "Beşbucaqlı" ? 5 : 6;
                    var pts = new Point[n];
                    for (int i = 0; i < n; i++)
                    {
                        double t = -Math.PI / 2 + i * 2 * Math.PI / n;
                        pts[i] = P(W / 2 + W / 2 * Math.Cos(t), H / 2 + H / 2 * Math.Sin(t));
                    }
                    Polygon(angles, pts);
                    break;
                }
                case "Çevrə / Ellips":
                {
                    _dc.DrawEllipse(_fill, _pen, new Point(W / 2, H / 2), W / 2, H / 2);
                    if (angles)
                    {
                        var c = new Point(W / 2, H / 2);
                        _dc.DrawLine(_thinDash, new Point(0, H / 2), new Point(W, H / 2));
                        _dc.DrawLine(_thinDash, new Point(W / 2, 0), new Point(W / 2, H));
                        _dc.DrawEllipse(_pen.Brush, null, c, 2.5, 2.5);
                        Badge(new Point(c.X + 6, c.Y - 22), Math.Abs(W - H) < 1 ? $"r = {Math.Round(W / 2)}" : "O");
                    }
                    break;
                }
                case "Koordinat (XY)":
                {
                    double cx = W / 2, cy = H / 2;
                    Line(P(0, cy), P(W, cy));
                    Line(P(cx, H), P(cx, 0));
                    ArrowHead(P(0, cy), P(W, cy));
                    ArrowHead(P(cx, H), P(cx, 0));
                    var tick = new Pen(_pen.Brush, Math.Max(1, _thickness * 0.5)); tick.Freeze();
                    double step = 25;
                    for (double x = cx + step; x < W - 12; x += step) _dc.DrawLine(tick, P(x, cy - 4), P(x, cy + 4));
                    for (double x = cx - step; x > 4; x -= step) _dc.DrawLine(tick, P(x, cy - 4), P(x, cy + 4));
                    for (double y = cy + step; y < H - 4; y += step) _dc.DrawLine(tick, P(cx - 4, y), P(cx + 4, y));
                    for (double y = cy - step; y > 12; y -= step) _dc.DrawLine(tick, P(cx - 4, y), P(cx + 4, y));
                    Label(P(W - 12, cy + 6), "x");
                    Label(P(cx + 8, 2), "y");
                    Label(P(cx - 14, cy + 4), "O");
                    break;
                }
                case "Transportir":
                {
                    var c = new Point(W / 2, H);
                    double rx = W / 2, ry = H;
                    var g = new StreamGeometry();
                    using (var ctx = g.Open())
                    {
                        ctx.BeginFigure(new Point(0, H), true, true);
                        ctx.ArcTo(new Point(W, H), new Size(rx, ry), 0, false, SweepDirection.Clockwise, true, false);
                    }
                    g.Freeze();
                    var pf = new SolidColorBrush(Color.FromArgb(34, 0, 168, 255)); pf.Freeze();
                    _dc.DrawGeometry(pf, _pen, g);
                    var tickPen = new Pen(_pen.Brush, 1); tickPen.Freeze();
                    for (int deg = 0; deg <= 180; deg += 5)
                    {
                        double t = Math.PI * deg / 180.0;
                        double cos = Math.Cos(t), sin = Math.Sin(t);
                        double len = deg % 10 == 0 ? 0.12 : 0.06;
                        var o = new Point(c.X - rx * cos, c.Y - ry * sin);
                        var i = new Point(c.X - rx * (1 - len) * cos, c.Y - ry * (1 - len) * sin);
                        _dc.DrawLine(tickPen, o, i);
                        if (deg % 30 == 0 && W > 140)
                        {
                            var lp = new Point(c.X - rx * 0.78 * cos, c.Y - ry * 0.78 * sin);
                            Label(new Point(lp.X - 9, lp.Y - 7), deg.ToString(CultureInfo.InvariantCulture), 10);
                        }
                    }
                    _dc.DrawEllipse(_pen.Brush, null, c, 3, 3);
                    break;
                }
                // ==================== 3D FİQURLAR ====================
                case "3D Kub / Paralelepiped":
                {
                    double fw = W - dx;
                    Point f1 = P(0, dy), f2 = P(fw, dy), f3 = P(fw, H), f4 = P(0, H);
                    Point b1 = P(dx, 0), b2 = P(W, 0), b3 = P(W, H - dy), b4 = P(dx, H - dy);
                    PaintFaces(W, H, d);
                    Dash(b1, b4); Dash(b4, b3); Dash(f4, b4);
                    Line(f1, f2); Line(f2, f3); Line(f3, f4); Line(f4, f1);
                    Line(b1, b2); Line(b2, b3); Line(f1, b1); Line(f2, b2); Line(f3, b3);
                    if (angles) { AngleMark(f1, f4, f3); AngleMark(f2, f1, b1); }
                    break;
                }
                case "3D Piramida":
                {
                    Point apex = P(W / 2, 0);
                    Point f4 = P(0, H), f3 = P(W - dx, H), b3 = P(W, H - dy), b4 = P(dx, H - dy);
                    PaintFaces(W, H, d);
                    Dash(f4, b4); Dash(b4, b3); Dash(apex, b4);
                    Line(f4, f3); Line(f3, b3); Line(apex, f4); Line(apex, f3); Line(apex, b3);
                    if (angles) { AngleMark(f4, apex, f3); AngleMark(apex, f4, f3); AngleMark(f4, f3, apex); }
                    break;
                }
                case "3D Üçbucaqlı prizma":
                {
                    double fw = W - dx;
                    Point fT = P(fw / 2, dy), fL = P(0, H), fR = P(fw, H);
                    Point bT = P(fw / 2 + dx, 0), bL = P(dx, H - dy), bR = P(W, H - dy);
                    PaintFaces(W, H, d);
                    Dash(fL, bL); Dash(bT, bL); Dash(bL, bR);
                    Line(fT, fL); Line(fL, fR); Line(fR, fT);
                    Line(fT, bT); Line(fR, bR); Line(bT, bR);
                    if (angles) { AngleMark(fR, fT, fL); AngleMark(fT, fL, fR); AngleMark(fL, fR, fT); }
                    break;
                }
                case "3D Silindr":
                {
                    double ry = Math.Min(Math.Max(8, d * 0.28), H / 3);
                    var top = new Point(W / 2, ry);
                    var bot = new Point(W / 2, H - ry);
                    PaintFaces(W, H, d);
                    _dc.DrawEllipse(null, _pen, top, W / 2, ry);
                    _dc.DrawEllipse(null, _dashPen, bot, W / 2, ry);
                    HalfArc(0, H - ry, W, ry, false);
                    _dc.DrawLine(_pen, new Point(0, ry), new Point(0, H - ry));
                    _dc.DrawLine(_pen, new Point(W, ry), new Point(W, H - ry));
                    if (angles)
                    {
                        _dc.DrawLine(_thinDash, top, bot);
                        _dc.DrawLine(_thinDash, bot, new Point(W, H - ry));
                        RightAngleMark(bot, new Point(W / 2, H / 2), new Point(W, H - ry));
                        Badge(new Point(W / 2 + 6, H / 2 - 10), "h");
                        Badge(new Point(W * 0.72, H - ry - 20), "r");
                    }
                    break;
                }
                case "3D Konus":
                {
                    double ry = Math.Min(Math.Max(8, d * 0.28), H / 3);
                    var apex = new Point(W / 2, 0);
                    var bot = new Point(W / 2, H - ry);
                    PaintFaces(W, H, d);
                    _dc.DrawEllipse(null, _dashPen, bot, W / 2, ry);
                    HalfArc(0, H - ry, W, ry, false);
                    _dc.DrawLine(_pen, apex, new Point(0, H - ry));
                    _dc.DrawLine(_pen, apex, new Point(W, H - ry));
                    if (angles)
                    {
                        _dc.DrawLine(_thinDash, apex, bot);
                        _dc.DrawLine(_thinDash, bot, new Point(W, H - ry));
                        RightAngleMark(bot, apex, new Point(W, H - ry));
                        AngleMark(new Point(0, H - ry), apex, new Point(W, H - ry));
                        AngleMark(apex, new Point(0, H - ry), new Point(W, H - ry));
                    }
                    break;
                }
                case "3D Sfera":
                {
                    PaintFaces(W, H, d);
                    _dc.DrawEllipse(null, _pen, new Point(W / 2, H / 2), W / 2, H / 2);
                    double ry = Math.Min(Math.Max(8, d * 0.35), H / 2.5);
                    _dc.DrawEllipse(null, _thinDash, new Point(W / 2, H / 2), W / 2, ry);
                    var eqPen = new Pen(_pen.Brush, Math.Max(1.2, _thickness * 0.65)); eqPen.Freeze();
                    HalfArc(0, H / 2, W, ry, false, eqPen);
                    if (angles)
                    {
                        var c = new Point(W / 2, H / 2);
                        _dc.DrawEllipse(_pen.Brush, null, c, 2.5, 2.5);
                        _dc.DrawLine(_thinDash, c, new Point(W, H / 2));
                        Badge(new Point(W * 0.7, H / 2 - 20), "R");
                    }
                    break;
                }
                default:
                    _dc.DrawRectangle(_fill, _pen, new Rect(0, 0, W, H));
                    break;
            }
            DrawMarks(W, H);
        }

        // ------------------------------------------------------------------
        // Çəkmə köməkçiləri
        // ------------------------------------------------------------------
        private void Line(Point a, Point b) => _dc.DrawLine(_pen, a, b);

        private void Dash(Point a, Point b) => _dc.DrawLine(_dashPen, a, b);

        private void Fill(params Point[] pts)
        {
            var g = new StreamGeometry();
            using (var c = g.Open())
            {
                c.BeginFigure(pts[0], true, true);
                c.PolyLineTo(pts.Skip(1).ToList(), false, false);
            }
            g.Freeze();
            _dc.DrawGeometry(_fill, null, g);
        }

        // ------------------------------------------------------------------
        // 3D üzlər: lövhədə toxunub rəngləmək (hər üz ayrı rəng) + əlavə xətlər
        // ------------------------------------------------------------------
        private struct Face { public string Id; public Point[] Poly; public double Ecx, Ecy, Erx, Ery; public bool Ell; }

        private List<Face> FaceGeom(double W, double H, double d)
        {
            double dx = Math.Min(d * 0.707, W * 0.6), dy = Math.Min(d * 0.5, H * 0.6);
            double fw = W - dx;
            var list = new List<Face>();
            Point Pt(double x, double y) => new Point(x, y);
            switch (_kind)
            {
                case "3D Kub / Paralelepiped":
                    list.Add(new Face { Id = "front", Poly = new[] { Pt(0, dy), Pt(fw, dy), Pt(fw, H), Pt(0, H) } });
                    list.Add(new Face { Id = "top", Poly = new[] { Pt(0, dy), Pt(dx, 0), Pt(W, 0), Pt(fw, dy) } });
                    list.Add(new Face { Id = "right", Poly = new[] { Pt(fw, dy), Pt(W, 0), Pt(W, H - dy), Pt(fw, H) } });
                    break;
                case "3D Piramida":
                    list.Add(new Face { Id = "front", Poly = new[] { Pt(W / 2, 0), Pt(0, H), Pt(W - dx, H) } });
                    list.Add(new Face { Id = "right", Poly = new[] { Pt(W / 2, 0), Pt(W - dx, H), Pt(W, H - dy) } });
                    break;
                case "3D Üçbucaqlı prizma":
                    list.Add(new Face { Id = "front", Poly = new[] { Pt(fw / 2, dy), Pt(0, H), Pt(fw, H) } });
                    list.Add(new Face { Id = "right", Poly = new[] { Pt(fw, H), Pt(fw / 2, dy), Pt(fw / 2 + dx, 0), Pt(W, H - dy) } });
                    break;
                case "3D Silindr":
                {
                    double ry = Math.Min(Math.Max(8, d * 0.28), H / 3);
                    list.Add(new Face { Id = "body", Poly = new[] { Pt(0, ry), Pt(W, ry), Pt(W, H - ry), Pt(0, H - ry) } });
                    list.Add(new Face { Id = "top", Ell = true, Ecx = W / 2, Ecy = ry, Erx = W / 2, Ery = ry });
                    break;
                }
                case "3D Konus":
                {
                    double ry = Math.Min(Math.Max(8, d * 0.28), H / 3);
                    list.Add(new Face { Id = "body", Poly = new[] { Pt(W / 2, 0), Pt(0, H - ry), Pt(W, H - ry) } });
                    list.Add(new Face { Id = "base", Ell = true, Ecx = W / 2, Ecy = H - ry, Erx = W / 2, Ery = ry });
                    break;
                }
                case "3D Sfera":
                    list.Add(new Face { Id = "body", Ell = true, Ecx = W / 2, Ecy = H / 2, Erx = W / 2, Ery = H / 2 });
                    break;
            }
            return list;
        }

        private void PaintFaces(double W, double H, double d)
        {
            foreach (var f in FaceGeom(W, H, d))
            {
                Brush b = null;
                if (_faces.TryGetValue(f.Id, out var fc)) { var sb = new SolidColorBrush(Color.FromArgb(128, fc.R, fc.G, fc.B)); sb.Freeze(); b = sb; }
                else if (_filled && (f.Id == "front" || f.Id == "body")) b = _fill;
                if (b == null) continue;
                if (f.Ell) _dc.DrawEllipse(b, null, new Point(f.Ecx, f.Ecy), f.Erx, f.Ery);
                else Fill2(b, f.Poly);
            }
        }
        private void Fill2(Brush b, Point[] pts)
        {
            var g = new StreamGeometry();
            using (var c = g.Open()) { c.BeginFigure(pts[0], true, true); c.PolyLineTo(pts.Skip(1).ToList(), false, false); }
            g.Freeze();
            _dc.DrawGeometry(b, null, g);
        }

        /// <summary>Lokal nöqtə (elementin daxili koordinatı) hansı 3D üzə düşür?</summary>
        public string FaceAtLocal(Point p)
        {
            double W = Math.Max(4, ActualWidth), H = Math.Max(4, ActualHeight);
            if (Math.Abs(_rotate) > 0.01) { var m = new Matrix(); m.RotateAt(-_rotate, W / 2, H / 2); p = m.Transform(p); }
            if (Is3DView) return FaceAt3D(p, W, H);
            foreach (var f in FaceGeom(W, H, _depth))
            {
                if (f.Ell) { double nx = (p.X - f.Ecx) / f.Erx, ny = (p.Y - f.Ecy) / f.Ery; if (nx * nx + ny * ny <= 1) return f.Id; }
                else if (PointInPoly(p, f.Poly)) return f.Id;
            }
            return null;
        }
        private static bool PointInPoly(Point p, Point[] pts)
        {
            bool inside = false;
            for (int i = 0, j = pts.Length - 1; i < pts.Length; j = i++)
                if (((pts[i].Y > p.Y) != (pts[j].Y > p.Y)) && (p.X < (pts[j].X - pts[i].X) * (p.Y - pts[i].Y) / (pts[j].Y - pts[i].Y) + pts[i].X)) inside = !inside;
            return inside;
        }

        public static (string id, string label)[] MarkOptions(string kind)
        {
            if (kind == "Çevrə / Ellips") return new[] { ("radius", "Radius"), ("diameter", "Diametr") };
            if (kind == "Üçbucaq" || kind == "Düzbucaqlı üçbucaq") return new[] { ("height", "Hündürlük"), ("median", "Median"), ("bisector", "Tənbölən") };
            if (kind == "Düzbucaqlı" || kind == "Paraleloqram" || kind == "Trapesiya") return new[] { ("diagonal", "Diaqonal") };
            return System.Array.Empty<(string, string)>();
        }

        private Point[] TriVerts(double W, double H)
        {
            if (_kind == "Üçbucaq") return new[] { P(W / 2, 0), P(0, H), P(W, H) };
            if (_kind == "Düzbucaqlı üçbucaq") return new[] { P(0, 0), P(0, H), P(W, H) };
            return null;
        }
        private static Point FootPerp(Point A, Point B, Point C) { double bx = C.X - B.X, by = C.Y - B.Y, L2 = bx * bx + by * by; if (L2 < 1) L2 = 1; double t = ((A.X - B.X) * bx + (A.Y - B.Y) * by) / L2; return new Point(B.X + t * bx, B.Y + t * by); }
        private static Point BisFoot(Point A, Point B, Point C) { double ab = (A - B).Length, ac = (A - C).Length, s = ab + ac; double t = s < 1 ? 0.5 : ab / s; return new Point(B.X + t * (C.X - B.X), B.Y + t * (C.Y - B.Y)); }

        private void DrawMarks(double W, double H)
        {
            if (_marks.Count == 0) return;
            double cx = W / 2, cy = H / 2;
            var mp = _markPen;
            foreach (var id in _marks)
            {
                if (_kind == "Çevrə / Ellips")
                {
                    if (id == "radius") { _dc.DrawLine(mp, new Point(cx, cy), new Point(W, cy)); _dc.DrawEllipse(_pen.Brush, null, new Point(cx, cy), 2.5, 2.5); Badge(new Point(cx + W * 0.24, cy - 18), "r"); }
                    else if (id == "diameter") { _dc.DrawLine(mp, new Point(0, cy), new Point(W, cy)); Badge(new Point(cx - 6, cy - 18), "d"); }
                }
                else
                {
                    var tv = TriVerts(W, H);
                    if (tv != null)
                    {
                        Point A = tv[0], B = tv[1], C = tv[2];
                        if (id == "height") { var D = FootPerp(A, B, C); _dc.DrawLine(mp, A, D); RightAngleMark(D, A, C); Badge(new Point(D.X + 5, D.Y - 20), "90°"); }
                        else if (id == "median") { var D = new Point((B.X + C.X) / 2, (B.Y + C.Y) / 2); _dc.DrawLine(mp, A, D); Tick(B, D); Tick(D, C); }
                        else if (id == "bisector") { var D = BisFoot(A, B, C); _dc.DrawLine(mp, A, D); AngleBadge(A, B, D); AngleBadge(A, D, C); }
                    }
                    else if (id == "diagonal")
                    {
                        Point c0 = P(0, 0), c1 = P(W, 0), c2 = P(W, H), c3 = P(0, H);
                        _dc.DrawLine(mp, c0, c2);
                        _dc.DrawLine(mp, c1, c3);
                        AngleBadge(c0, c1, c2);
                        AngleBadge(c2, c3, c0);
                    }
                }
            }
        }

        private static Brush HexBrush(string hex)
        {
            try { return new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex)); } catch { return Brushes.Gray; }
        }

        /// <summary>Fən ikonunu (SVG yolları) verilmiş ölçüdə çəkir. Web drawIcon() ilə eyni görünüş.</summary>
        private void DrawIcon(double W, double H)
        {
            IconDef def = (_icon != null && Icons.ById.TryGetValue(_icon, out var d)) ? d : null;
            var ownBrush = new SolidColorBrush(_color);
            if (def == null) { _dc.DrawRectangle(null, new Pen(ownBrush, 2), new Rect(1, 1, Math.Max(2, W - 2), Math.Max(2, H - 2))); return; }
            var scale = new ScaleTransform(W / def.VbW, H / def.VbH);
            scale.Freeze();
            // Dinamik maye — konturlardan əvvəl, səviyyə xəttinə qədər kəsilmiş halda
            if (def.Liquid.Has)
            {
                var lq = def.Liquid;
                double lvl = _liqLevel.HasValue ? Math.Max(0, Math.Min(1, _liqLevel.Value)) : lq.Level;
                if (lvl > 0.001)
                {
                    double clipY = lq.Bottom - lvl * (lq.Bottom - lq.Top);
                    Geometry lg = null;
                    try { lg = Geometry.Parse(lq.D); } catch { }
                    if (lg != null)
                    {
                        lg.Transform = scale;
                        _dc.PushClip(new RectangleGeometry(new Rect(0, clipY * (H / def.VbH), W, H)));
                        _dc.DrawGeometry(HexBrush(_liqColor ?? lq.Color), null, lg);
                        _dc.Pop();
                    }
                }
            }
            foreach (var pa in def.Paths)
            {
                Geometry g;
                try { g = Geometry.Parse(pa.D); } catch { continue; }
                g.Transform = scale;
                Brush fill = null; Pen pen = null;
                if (pa.C)
                {
                    if (pa.Fill != null) fill = ownBrush;
                    else pen = new Pen(ownBrush, pa.W) { LineJoin = PenLineJoin.Round, StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
                }
                else
                {
                    if (pa.Fill != null) fill = HexBrush(pa.Fill);
                    if (pa.Stroke != null) pen = new Pen(HexBrush(pa.Stroke), pa.W) { LineJoin = PenLineJoin.Round, StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
                }
                if (fill != null || pen != null) _dc.DrawGeometry(fill, pen, g);
            }
        }

        /// <summary>Təpə v-də a və b qolları arasındakı bucağın qövsünü və dərəcəsini göstərir.</summary>
        private void AngleBadge(Point v, Point a, Point b)
        {
            Vector u1 = a - v, u2 = b - v;
            double m1 = u1.Length, m2 = u2.Length;
            if (m1 < 10 || m2 < 10) return;
            u1.Normalize(); u2.Normalize();
            double r = Math.Min(20, Math.Min(m1, m2) * 0.4);
            double cross = u1.X * u2.Y - u1.Y * u2.X;
            var g = new StreamGeometry();
            using (var c = g.Open()) { c.BeginFigure(v + u1 * r, false, false); c.ArcTo(v + u2 * r, new Size(r, r), 0, false, cross < 0 ? SweepDirection.Counterclockwise : SweepDirection.Clockwise, true, false); }
            g.Freeze(); _dc.DrawGeometry(null, _markPen, g);
            Vector bis = u1 + u2; if (bis.Length < 0.01) bis = new Vector(-u1.Y, u1.X); bis.Normalize();
            var lp = v + bis * (r + 12);
            Badge(new Point(lp.X - 13, lp.Y - 9), Deg(AngleDegrees(a, v, b)));
        }
        /// <summary>Bərabərlik cizgisi (parçanın ortasında kiçik perpendikulyar).</summary>
        private void Tick(Point p, Point q)
        {
            var mid = new Point((p.X + q.X) / 2, (p.Y + q.Y) / 2);
            Vector d = q - p; double L = d.Length; if (L < 1) return;
            var nrm = new Vector(-d.Y / L, d.X / L) * 5;
            _dc.DrawLine(_markPen, mid + nrm, mid - nrm);
        }

        private void Polygon(bool angles, params Point[] pts)
        {
            var g = new StreamGeometry();
            using (var c = g.Open())
            {
                c.BeginFigure(pts[0], true, true);
                c.PolyLineTo(pts.Skip(1).ToList(), true, true);
            }
            g.Freeze();
            _dc.DrawGeometry(_fill, _pen, g);
            if (!angles) return;
            int n = pts.Length;
            for (int i = 0; i < n; i++)
                AngleMark(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n]);
        }

        /// <summary>Ellipsin ön (aşağı) yarısı.</summary>
        private void HalfArc(double x0, double cy, double w, double ry, bool top, Pen pen = null)
        {
            var g = new StreamGeometry();
            using (var c = g.Open())
            {
                c.BeginFigure(new Point(x0, cy), false, false);
                c.ArcTo(new Point(x0 + w, cy), new Size(w / 2, ry), 0, false,
                    top ? SweepDirection.Clockwise : SweepDirection.Counterclockwise, true, false);
            }
            g.Freeze();
            _dc.DrawGeometry(null, pen ?? _pen, g);
        }

        private void ArrowHead(Point from, Point to)
        {
            double ang = Math.Atan2(to.Y - from.Y, to.X - from.X);
            double len = Math.Max(12, _thickness * 3.5);
            var p1 = new Point(to.X - len * Math.Cos(ang - 0.4), to.Y - len * Math.Sin(ang - 0.4));
            var p2 = new Point(to.X - len * Math.Cos(ang + 0.4), to.Y - len * Math.Sin(ang + 0.4));
            _dc.DrawLine(_pen, to, p1);
            _dc.DrawLine(_pen, to, p2);
        }

        public static double AngleDegrees(Point prev, Point v, Point next)
        {
            double v1x = prev.X - v.X, v1y = prev.Y - v.Y, v2x = next.X - v.X, v2y = next.Y - v.Y;
            double m1 = Math.Sqrt(v1x * v1x + v1y * v1y), m2 = Math.Sqrt(v2x * v2x + v2y * v2y);
            if (m1 < 1 || m2 < 1) return 0;
            double dot = Math.Max(-1, Math.Min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
            return Math.Round(Math.Acos(dot) * 180.0 / Math.PI, 1);
        }

        private static string Deg(double d)
        {
            double r = Math.Round(d, 1);
            return (Math.Abs(r - Math.Round(r)) < 0.05 ? Math.Round(r).ToString(CultureInfo.InvariantCulture)
                                                       : r.ToString("0.0", CultureInfo.InvariantCulture)) + "°";
        }

        private void RightAngleMark(Point v, Point a, Point b)
        {
            Vector u1 = a - v, u2 = b - v;
            if (u1.Length < 8 || u2.Length < 8) return;
            u1.Normalize(); u2.Normalize();
            double s = 12;
            var pA = v + u1 * s; var pB = v + (u1 + u2) * s; var pC = v + u2 * s;
            _dc.DrawLine(_markPen, pA, pB);
            _dc.DrawLine(_markPen, pB, pC);
        }

        /// <summary>Təpədəki bucağın qövsünü və dərəcə nişanını çəkir.</summary>
        private void AngleMark(Point prev, Point v, Point next)
        {
            double deg = AngleDegrees(prev, v, next);
            if (deg <= 0) return;
            Vector a = prev - v, b = next - v;
            double m1 = a.Length, m2 = b.Length;
            if (m1 < 8 || m2 < 8) return;
            a.Normalize(); b.Normalize();
            double r = Math.Min(22, Math.Min(m1, m2) * 0.35);
            if (r >= 6)
            {
                if (Math.Abs(deg - 90) < 0.5)
                {
                    double s = Math.Min(14, r);
                    var pA = v + a * s; var pB = v + (a + b) * s; var pC = v + b * s;
                    _dc.DrawLine(_markPen, pA, pB);
                    _dc.DrawLine(_markPen, pB, pC);
                }
                else
                {
                    double cross = a.X * b.Y - a.Y * b.X;
                    var g = new StreamGeometry();
                    using (var c = g.Open())
                    {
                        c.BeginFigure(v + a * r, false, false);
                        c.ArcTo(v + b * r, new Size(r, r), 0, false,
                            cross >= 0 ? SweepDirection.Clockwise : SweepDirection.Counterclockwise, true, false);
                    }
                    g.Freeze();
                    _dc.DrawGeometry(null, _markPen, g);
                }
            }
            Vector bis = a + b;
            if (bis.Length < 0.01) bis = new Vector(-a.Y, a.X);
            bis.Normalize();
            double dist = Math.Min(38, Math.Max(22, Math.Min(m1, m2) * 0.42));
            var lp = v + bis * dist;
            Badge(new Point(lp.X - 14, lp.Y - 9), Deg(deg));
        }

        private static readonly Brush LabelBg = Frozen(new SolidColorBrush(Color.FromArgb(0xE6, 0xFF, 0xFF, 0xFF)));

        private void DrawGraph(double W, double H)
        {
            double xr = _xRange, unit = W / (2 * xr), yr = H / 2 / unit;
            _dc.PushClip(new RectangleGeometry(new Rect(0, 0, W, H)));
            // Ağ fon paneli: qrafik qara/yaşıl lövhədə də tam aydın görünsün
            _dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, W, H));
            var grid = new Pen(Frozen(new SolidColorBrush(Color.FromArgb(90, 90, 140, 190))), 1); grid.Freeze();
            for (int k = -(int)Math.Floor(xr); k <= xr; k++) { double X = W / 2 + k * unit; _dc.DrawLine(grid, new Point(X, 0), new Point(X, H)); }
            for (int k = -(int)Math.Floor(yr); k <= yr; k++) { double Y = H / 2 - k * unit; _dc.DrawLine(grid, new Point(0, Y), new Point(W, Y)); }
            var axis = new Pen(Brushes.Black, 1.5); axis.Freeze();
            _dc.DrawLine(axis, new Point(0, H / 2), new Point(W, H / 2));
            _dc.DrawLine(axis, new Point(W / 2, H), new Point(W / 2, 0));
            int step = unit < 18 ? 5 : unit < 32 ? 2 : 1;
            var face = new Typeface("Segoe UI");
            for (int k = -(int)Math.Floor(xr); k <= xr; k++)
                if (k != 0 && k % step == 0) _dc.DrawText(new FormattedText(k.ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture, FlowDirection.LeftToRight, face, 11, Brushes.Black, _ppd), new Point(W / 2 + k * unit - 4, H / 2 + 2));
            for (int k = -(int)Math.Floor(yr); k <= yr; k++)
                if (k != 0 && k % step == 0) _dc.DrawText(new FormattedText(k.ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture, FlowDirection.LeftToRight, face, 11, Brushes.Black, _ppd), new Point(W / 2 + 4, H / 2 - k * unit - 7));
            Func<double, double> f = null;
            try { f = MathExpr.Compile(_expr); } catch { }
            if (f != null)
            {
                var g = new StreamGeometry();
                using (var c = g.Open())
                {
                    bool pen = false; double prevY = 0;
                    for (double px = 0; px <= W; px += 1)
                    {
                        double y = f((px - W / 2) / unit), Y = H / 2 - y * unit;
                        if (double.IsNaN(y) || double.IsInfinity(y)) { pen = false; continue; }
                        if (pen && Math.Abs(Y - prevY) > H * 2) pen = false;
                        if (!pen) { c.BeginFigure(new Point(px, Y), false, false); pen = true; } else c.LineTo(new Point(px, Y), true, true);
                        prevY = Y;
                    }
                }
                g.Freeze();
                _dc.DrawGeometry(null, new Pen(_pen.Brush, _thickness) { LineJoin = PenLineJoin.Round }, g);
            }
            _dc.Pop();
            var label = new FormattedText("y = " + _expr, CultureInfo.InvariantCulture, FlowDirection.LeftToRight, BadgeFace, 15, _pen.Brush, _ppd);
            _dc.DrawRectangle(LabelBg, null, new Rect(6, 6, label.Width + 10, label.Height + 4));
            _dc.DrawText(label, new Point(11, 8));
            _dc.DrawRectangle(null, new Pen(new SolidColorBrush(Color.FromArgb(64, 0, 0, 0)), 1), new Rect(0, 0, W, H));
        }

        private static readonly Brush BadgeBg = Frozen(new SolidColorBrush(Color.FromArgb(0xCC, 0x1E, 0x1E, 0x1E)));
        private static readonly Typeface BadgeFace = new Typeface(new FontFamily("Segoe UI"), FontStyles.Normal, FontWeights.Bold, FontStretches.Normal);

        private static Brush Frozen(Brush b) { b.Freeze(); return b; }

        private void Badge(Point at, string text)
        {
            var ft = new FormattedText(text, CultureInfo.InvariantCulture, FlowDirection.LeftToRight, BadgeFace, 11, Brushes.Yellow, _ppd);
            _dc.DrawRoundedRectangle(BadgeBg, null, new Rect(at.X, at.Y, ft.Width + 6, ft.Height + 2), 3, 3);
            _dc.DrawText(ft, new Point(at.X + 3, at.Y + 1));
        }

        private void Label(Point at, string text, double size = 13)
        {
            var ft = new FormattedText(text, CultureInfo.InvariantCulture, FlowDirection.LeftToRight, BadgeFace, size, _pen.Brush, _ppd);
            _dc.DrawText(ft, at);
        }
    }
}
