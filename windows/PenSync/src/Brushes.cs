using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Ink;
using System.Windows.Input;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>Fırça növləri (Android versiyası ilə eyni adlar — layihə faylı ortaqdır).</summary>
    public static class BrushKinds
    {
        public static readonly (string id, string icon, string name)[] All =
        {
            ("pen", "✒️", "Qələm"),
            ("pencil", "✏️", "Karandaş"),
            ("brush", "🖌️", "Fırça"),
            ("calli", "🖋️", "Kalliqrafiya"),
            ("neon", "💡", "Neon"),
            ("spray", "💨", "Sprey"),
            ("dashed", "┄", "Qırıq xətt"),
            ("dotted", "⋯", "Nöqtəli xətt"),
            ("laser", "🔴", "Lazer (yox olur)"),
        };

        public static string Icon(string id) => All.FirstOrDefault(b => b.id == id).icon ?? "✒️";

        /// <summary>Xəttin fırça növü DrawingAttributes içində saxlanılır (kopyalananda itmir).</summary>
        public static readonly Guid BrushProp = new Guid("6f1d2b3a-7c4e-4a51-9b21-3e8a5d1c0b77");
        public static readonly Guid LaserProp = new Guid("0c8e9f42-1b7a-4d3e-8f60-5a2b9c4d7e11");
        public static readonly Guid SizeProp = new Guid("9a4b7c21-5e3d-4f8a-b1c6-2d7e8f9a0b33");

        public static double SizeOf(DrawingAttributes da) =>
            da.ContainsPropertyData(SizeProp) && da.GetPropertyData(SizeProp) is double d ? d : Math.Max(1, da.Width);

        public static string Of(DrawingAttributes da) =>
            da.ContainsPropertyData(BrushProp) ? da.GetPropertyData(BrushProp) as string ?? "pen" : "pen";

        public static void Set(DrawingAttributes da, string brush)
        {
            if (brush == null || brush == "pen") { if (da.ContainsPropertyData(BrushProp)) da.RemovePropertyData(BrushProp); }
            else da.AddPropertyData(BrushProp, brush);
            if (brush == "laser") da.AddPropertyData(LaserProp, true);
            else if (da.ContainsPropertyData(LaserProp)) da.RemovePropertyData(LaserProp);
        }

        public static bool IsLaser(Stroke s) => s.DrawingAttributes.ContainsPropertyData(LaserProp);

        /// <summary>Fırçaya görə canlı çəkmə atributları (qələmi qaldırana qədər görünən).</summary>
        public static void Configure(DrawingAttributes da, string brush, double t)
        {
            da.StylusTip = StylusTip.Ellipse;
            da.StylusTipTransform = Matrix.Identity;
            da.Width = da.Height = t;
            da.IgnorePressure = false;
            da.AddPropertyData(SizeProp, t);
            da.FitToCurve = true;
            switch (brush)
            {
                case "pencil": da.Width = da.Height = Math.Max(1, t * 0.6); break;
                case "brush": da.Width = da.Height = t * 2.4; break;
                case "calli":
                    da.StylusTip = StylusTip.Rectangle;
                    da.Width = t * 3.2; da.Height = Math.Max(1, t * 0.5);
                    var m = Matrix.Identity; m.Rotate(-45); da.StylusTipTransform = m;
                    da.IgnorePressure = true;
                    break;
                case "neon": case "laser": da.Width = da.Height = t * 1.3; break;
                case "spray": da.Width = da.Height = Math.Max(2, t); break;
            }
            Set(da, brush);
        }
    }

    /// <summary>Xüsusi görünüşlü xətt: karandaş, fırça, neon, sprey, qırıq / nöqtəli.</summary>
    public sealed class BrushStroke : Stroke
    {
        public BrushStroke(StylusPointCollection pts, DrawingAttributes da) : base(pts, da) { }

        public string Brush => BrushKinds.Of(DrawingAttributes);

        protected override void DrawCore(DrawingContext dc, DrawingAttributes da)
        {
            string b = Brush;
            if (b == "calli" || b == "pen") { base.DrawCore(dc, da); return; }
            var color = da.Color;
            double t = BrushKinds.SizeOf(da);
            var pts = StylusPoints;
            if (pts.Count == 0) return;
            var geo = PathGeometry(pts);
            switch (b)
            {
                case "pencil":
                {
                    var rnd = new Random((int)(pts[0].X * 7 + pts[0].Y * 13));
                    dc.DrawGeometry(null, MakePen(color, Math.Max(1, t * 0.6), 0.8), geo);
                    for (int k = 0; k < 2; k++)
                    {
                        var j = new StylusPointCollection(pts.Select(p => new StylusPoint(p.X + (rnd.NextDouble() - 0.5) * t * 0.9, p.Y + (rnd.NextDouble() - 0.5) * t * 0.9)));
                        dc.DrawGeometry(null, MakePen(color, Math.Max(0.6, t * 0.3), 0.28), PathGeometry(j));
                    }
                    break;
                }
                case "brush":
                {
                    int n = pts.Count;
                    if (n == 1) { dc.DrawEllipse(Solid(color, 1), null, pts[0].ToPoint(), t, t); break; }
                    int taper = Math.Max(2, Math.Min(12, (int)(n * 0.18)));
                    for (int i = 1; i < n; i++)
                    {
                        double k = Math.Min(1, Math.Min((double)i / taper, (double)(n - i) / taper));
                        double press = da.IgnorePressure ? 0.5 : pts[i].PressureFactor;
                        double w = Math.Max(0.8, t * 2.4 * (0.25 + 0.75 * k) * (0.4 + 1.2 * press));
                        dc.DrawLine(MakePen(color, w, 1), pts[i - 1].ToPoint(), pts[i].ToPoint());
                    }
                    break;
                }
                case "neon":
                case "laser":
                {
                    for (int g = 4; g >= 1; g--) dc.DrawGeometry(null, MakePen(color, t * 1.3 + g * t * 1.1, 0.12), geo);
                    dc.DrawGeometry(null, MakePen(color, t * 1.3, 1), geo);
                    dc.DrawGeometry(null, MakePen(Colors.White, Math.Max(1, t * 0.45), 0.9), geo);
                    break;
                }
                case "spray":
                {
                    var rnd = new Random((int)(pts[0].X * 11 + pts[0].Y * 17));
                    double r = t * 3 + 4; int dots = (int)Math.Round(6 + t * 1.5);
                    var brush = Solid(color, 0.55);
                    double acc = r; var last = pts[0].ToPoint();
                    foreach (var sp in pts)
                    {
                        var p = sp.ToPoint();
                        acc += (p - last).Length; last = p;
                        if (acc < r * 0.35) continue;
                        acc = 0;
                        for (int k = 0; k < dots; k++)
                        {
                            double a = rnd.NextDouble() * Math.PI * 2, d = r * Math.Sqrt(rnd.NextDouble()) * (0.4 + 0.6 * rnd.NextDouble());
                            dc.DrawRectangle(brush, null, new Rect(p.X + Math.Cos(a) * d, p.Y + Math.Sin(a) * d, 1.3, 1.3));
                        }
                    }
                    break;
                }
                case "dashed":
                {
                    var pen = MakePen(color, t, 1);
                    pen.DashStyle = new DashStyle(new double[] { (t * 3 + 4) / t, (t * 2 + 4) / t }, 0);
                    pen.DashCap = PenLineCap.Round;
                    dc.DrawGeometry(null, pen, geo);
                    break;
                }
                case "dotted":
                {
                    double w = t * 1.2;
                    var pen = MakePen(color, w, 1);
                    pen.DashStyle = new DashStyle(new double[] { 0.01, (t * 2.4 + 3) / w }, 0);
                    pen.DashCap = PenLineCap.Round;
                    dc.DrawGeometry(null, pen, geo);
                    break;
                }
                default: base.DrawCore(dc, da); break;
            }
        }

        private static Brush Solid(Color c, double alpha)
        {
            var b = new SolidColorBrush(Color.FromArgb((byte)(c.A * alpha), c.R, c.G, c.B));
            b.Freeze();
            return b;
        }

        private static Pen MakePen(Color c, double w, double alpha) =>
            new Pen(Solid(c, alpha), w) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round };

        private static Geometry PathGeometry(StylusPointCollection pts)
        {
            var g = new StreamGeometry();
            using (var c = g.Open())
            {
                c.BeginFigure(pts[0].ToPoint(), false, false);
                if (pts.Count == 1) c.LineTo(new Point(pts[0].X + 0.1, pts[0].Y + 0.1), true, false);
                for (int i = 1; i < pts.Count - 1; i++)
                {
                    var p = pts[i].ToPoint(); var q = pts[i + 1].ToPoint();
                    c.QuadraticBezierTo(p, new Point((p.X + q.X) / 2, (p.Y + q.Y) / 2), true, true);
                }
                if (pts.Count > 1) c.LineTo(pts[pts.Count - 1].ToPoint(), true, true);
            }
            g.Freeze();
            return g;
        }
    }

    // ======================================================================
    // Fiqur tanıma (Android versiyası ilə eyni alqoritm)
    // ======================================================================
    public static class ShapeRecognizer
    {
        public sealed class Result
        {
            public string Kind;            // line | ellipse | rect | poly
            public Point A, B;             // line
            public Rect Box;
            public double[] Poly;          // 0..1 nisbətində təpələr
        }

        private static double SegDist(Point p, Point a, Point b)
        {
            Vector d = b - a;
            double l2 = d.LengthSquared;
            double t = l2 > 0 ? Math.Clamp(Vector.Multiply(p - a, d) / l2, 0, 1) : 0;
            return (p - (a + d * t)).Length;
        }

        private static List<Point> Simplify(List<Point> pts, double eps)
        {
            if (pts.Count < 3) return pts.ToList();
            Point a = pts[0], b = pts[^1];
            int idx = -1; double max = 0;
            for (int i = 1; i < pts.Count - 1; i++) { double d = SegDist(pts[i], a, b); if (d > max) { max = d; idx = i; } }
            if (max <= eps) return new List<Point> { a, b };
            var left = Simplify(pts.GetRange(0, idx + 1), eps);
            var right = Simplify(pts.GetRange(idx, pts.Count - idx), eps);
            left.RemoveAt(left.Count - 1);
            left.AddRange(right);
            return left;
        }

        public static Point SnapAngle(Point a, Point b)
        {
            double len = (b - a).Length;
            double ang = Math.Atan2(b.Y - a.Y, b.X - a.X) * 180 / Math.PI;
            double s = Math.Round(ang / 15) * 15;
            if (Math.Abs(ang - s) > 5) return b;
            double r = s * Math.PI / 180;
            return new Point(a.X + Math.Cos(r) * len, a.Y + Math.Sin(r) * len);
        }

        public static Result Recognize(IList<Point> pts)
        {
            if (pts.Count < 6) return null;
            double x1 = pts.Min(p => p.X), y1 = pts.Min(p => p.Y), x2 = pts.Max(p => p.X), y2 = pts.Max(p => p.Y);
            double w = x2 - x1, h = y2 - y1, size = Math.Max(w, h);
            if (size < 30) return null;
            Point first = pts[0], last = pts[^1];
            double gap = (last - first).Length;
            if (gap > 0.25 * size)
            {
                double dev = pts.Max(p => SegDist(p, first, last));
                if (gap > 30 && dev < 0.05 * gap + 3) return new Result { Kind = "line", A = first, B = last };
                return null;
            }
            double cx = x1 + w / 2, cy = y1 + h / 2, rx = Math.Max(1, w / 2), ry = Math.Max(1, h / 2);
            double err = pts.Average(p => Math.Abs(Math.Sqrt(Math.Pow((p.X - cx) / rx, 2) + Math.Pow((p.Y - cy) / ry, 2)) - 1));
            var v = Simplify(pts.ToList(), 0.07 * size);
            if (v.Count > 2 && (v[0] - v[^1]).Length < 0.2 * size) v.RemoveAt(v.Count - 1);
            var merged = new List<Point>();
            foreach (var q in v) if (merged.Count == 0 || (q - merged[^1]).Length > 0.12 * size) merged.Add(q);
            if (merged.Count > 3 && (merged[0] - merged[^1]).Length < 0.12 * size) merged.RemoveAt(merged.Count - 1);
            v = merged;
            bool polyOk = v.Count >= 3 && v.Count <= 6;
            if (err < 0.1 && (!polyOk || v.Count > 4 || err < 0.06)) return new Result { Kind = "ellipse", Box = new Rect(x1, y1, w, h) };
            if (!polyOk) return null;
            if (v.Count == 4)
            {
                bool axis = true;
                for (int i = 0; i < 4; i++)
                {
                    var a = v[i]; var b = v[(i + 1) % 4];
                    double ang = Math.Abs(Math.Atan2(b.Y - a.Y, b.X - a.X) * 180 / Math.PI) % 90;
                    if (Math.Min(ang, 90 - ang) > 12) axis = false;
                }
                if (axis) return new Result { Kind = "rect", Box = new Rect(x1, y1, w, h) };
            }
            double bx = v.Min(p => p.X), by = v.Min(p => p.Y);
            double bw = Math.Max(1, v.Max(p => p.X) - bx), bh = Math.Max(1, v.Max(p => p.Y) - by);
            return new Result
            {
                Kind = "poly",
                Box = new Rect(bx, by, bw, bh),
                Poly = v.SelectMany(p => new[] { Math.Round((p.X - bx) / bw, 4), Math.Round((p.Y - by) / bh, 4) }).ToArray()
            };
        }
    }

    // ======================================================================
    // Riyazi ifadə (funksiya qrafiki üçün) — Android-dəki ilə eyni qaydalar
    // ======================================================================
    public static class MathExpr
    {
        private static readonly Dictionary<string, Func<double, double>> Fn = new Dictionary<string, Func<double, double>>
        {
            ["sin"] = Math.Sin, ["cos"] = Math.Cos, ["tan"] = Math.Tan, ["tg"] = Math.Tan,
            ["ctg"] = x => 1 / Math.Tan(x), ["cot"] = x => 1 / Math.Tan(x), ["sqrt"] = Math.Sqrt, ["abs"] = Math.Abs,
            ["ln"] = Math.Log, ["log"] = Math.Log10, ["lg"] = Math.Log10, ["exp"] = Math.Exp,
            ["arcsin"] = Math.Asin, ["arccos"] = Math.Acos, ["arctg"] = Math.Atan, ["atan"] = Math.Atan,
        };

        public static Func<double, double> Compile(string src)
        {
            string s = (src ?? "").ToLowerInvariant().Replace(" ", "").Replace(",", ".").Replace("·", "*").Replace("×", "*")
                .Replace("÷", "/").Replace("²", "^2").Replace("³", "^3").Replace("√", "sqrt").Replace("π", "pi");
            int i = 0;
            char Peek() => i < s.Length ? s[i] : '\0';
            Func<double, double> Expr()
            {
                var n = Term();
                while (Peek() == '+' || Peek() == '-')
                {
                    char op = s[i++]; var r = Term(); var l = n;
                    n = op == '+' ? x => l(x) + r(x) : x => l(x) - r(x);
                }
                return n;
            }
            Func<double, double> Term()
            {
                var n = Unary();
                while (true)
                {
                    if (Peek() == '*' || Peek() == '/') { char op = s[i++]; var r = Unary(); var l = n; n = op == '*' ? x => l(x) * r(x) : x => l(x) / r(x); }
                    else if (char.IsLetterOrDigit(Peek()) || Peek() == '.' || Peek() == '(') { var r = Unary(); var l = n; n = x => l(x) * r(x); }
                    else return n;
                }
            }
            Func<double, double> Unary()
            {
                if (Peek() == '-') { i++; var n = Unary(); return x => -n(x); }
                if (Peek() == '+') { i++; return Unary(); }
                return Power();
            }
            Func<double, double> Power()
            {
                var b = Atom();
                if (Peek() == '^') { i++; var e = Unary(); return x => Math.Pow(b(x), e(x)); }
                return b;
            }
            Func<double, double> Atom()
            {
                char c = Peek();
                if (c == '(') { i++; var n = Expr(); if (Peek() != ')') throw new FormatException("mötərizə bağlanmayıb"); i++; return n; }
                if (char.IsDigit(c) || c == '.')
                {
                    int j = i; while (char.IsDigit(Peek()) || Peek() == '.') i++;
                    double v = double.Parse(s.Substring(j, i - j), CultureInfo.InvariantCulture);
                    return _ => v;
                }
                if (char.IsLetter(c))
                {
                    int j = i; while (char.IsLetter(Peek())) i++;
                    string name = s.Substring(j, i - j);
                    if (!Fn.ContainsKey(name) && name != "x" && name != "pi" && name != "e")
                    {
                        if (name[0] == 'x') { i = j + 1; return x => x; }
                        throw new FormatException("naməlum: " + name);
                    }
                    if (name == "x") return x => x;
                    if (name == "pi") return _ => Math.PI;
                    if (name == "e") return _ => Math.E;
                    var f = Fn[name]; var arg = Atom();
                    return x => f(arg(x));
                }
                throw new FormatException("gözlənilməz simvol: " + (c == '\0' ? "son" : c.ToString()));
            }
            var result = Expr();
            if (i < s.Length) throw new FormatException("gözlənilməz simvol: " + s[i]);
            return result;
        }
    }
}
