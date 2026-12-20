using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>
    /// 3D fiqurların həqiqi fəza modeli: fiqur sola/sağa (Yaw), yuxarı/aşağı (Pitch) 360° fırlanır,
    /// ekran müstəvisində dönmə (Rotate) isə ShapeElement-də ayrıca tətbiq olunur — cəmi 6 istiqamət.
    /// Görünən tillər bütöv, arxada qalanlar qırıq xətlə çəkilir.
    /// </summary>
    public sealed partial class ShapeElement
    {
        private double _yaw, _pitch;
        /// <summary>Sola/sağa fırlatma (dərəcə).</summary>
        public double Yaw { get => _yaw; set { _yaw = Norm(value); InvalidateVisual(); } }
        /// <summary>Yuxarı/aşağı fırlatma (dərəcə).</summary>
        public double Pitch { get => _pitch; set { _pitch = Norm(value); InvalidateVisual(); } }

        /// <summary>Fiqur klassik (dərslik) görünüşdən çıxıb 3D modellə çəkilir?</summary>
        public bool Is3DView => Is3D && (Math.Abs(_yaw) > 0.01 || Math.Abs(_pitch) > 0.01);

        private static double Norm(double a)
        {
            a %= 360;
            if (a > 180) a -= 360;
            if (a <= -180) a += 360;
            return Math.Abs(a) < 0.01 ? 0 : a;
        }

        private struct V3 { public double X, Y, Z; public V3(double x, double y, double z) { X = x; Y = y; Z = z; } }
        private sealed class MFace { public int[] Idx; public string Id; public bool Smooth; public V3 N; public double Zc; public bool Vis; public Point[] Scr; }
        private sealed class Mesh
        {
            public readonly List<V3> V = new List<V3>();
            public readonly List<MFace> F = new List<MFace>();
            public int Add(double x, double y, double z) { V.Add(new V3(x, y, z)); return V.Count - 1; }
            public void Face(string id, bool smooth, params int[] idx) => F.Add(new MFace { Idx = idx, Id = id, Smooth = smooth });
        }

        private const int Seg = 48;

        /// <summary>Klassik görünüşə yaxın başlanğıc bucaqlar (ilk basışda fiqur "sıçramasın").</summary>
        private (double yaw, double pitch) BaseView()
        {
            if (_kind == "3D Silindr" || _kind == "3D Konus" || _kind == "3D Sfera") return (0, 20);
            return (-30, 20);
        }

        private Mesh BuildMesh(double W, double H)
        {
            double d = _depth;
            double dx = Math.Min(d * 0.707, W * 0.6), dy = Math.Min(d * 0.5, H * 0.6);
            var m = new Mesh();
            switch (_kind)
            {
                case "3D Kub / Paralelepiped":
                {
                    double a = Math.Max(10, W - dx) / 2, b = Math.Max(10, H - dy) / 2, c = Math.Max(5, d) / 2;
                    int v0 = m.Add(-a, -b, c), v1 = m.Add(a, -b, c), v2 = m.Add(a, b, c), v3 = m.Add(-a, b, c);
                    int v4 = m.Add(-a, -b, -c), v5 = m.Add(a, -b, -c), v6 = m.Add(a, b, -c), v7 = m.Add(-a, b, -c);
                    m.Face("front", false, v0, v1, v2, v3);
                    m.Face("back", false, v5, v4, v7, v6);
                    m.Face("top", false, v3, v2, v6, v7);
                    m.Face("bottom", false, v4, v5, v1, v0);
                    m.Face("right", false, v1, v5, v6, v2);
                    m.Face("left", false, v4, v0, v3, v7);
                    break;
                }
                case "3D Piramida":
                {
                    double a = Math.Max(10, W - dx) / 2, c = Math.Max(5, d) / 2, h = Math.Max(10, H - dy);
                    double yb = -h / 2;
                    int b0 = m.Add(-a, yb, c), b1 = m.Add(a, yb, c), b2 = m.Add(a, yb, -c), b3 = m.Add(-a, yb, -c);
                    int ap = m.Add(0, h / 2, 0);
                    m.Face("base", false, b3, b2, b1, b0);
                    m.Face("front", false, b0, b1, ap);
                    m.Face("right", false, b1, b2, ap);
                    m.Face("back", false, b2, b3, ap);
                    m.Face("left", false, b3, b0, ap);
                    break;
                }
                case "3D Üçbucaqlı prizma":
                {
                    double a = Math.Max(10, W - dx) / 2, b = Math.Max(10, H - dy) / 2, c = Math.Max(5, d) / 2;
                    int fL = m.Add(-a, -b, c), fR = m.Add(a, -b, c), fT = m.Add(0, b, c);
                    int bL = m.Add(-a, -b, -c), bR = m.Add(a, -b, -c), bT = m.Add(0, b, -c);
                    m.Face("front", false, fL, fR, fT);
                    m.Face("back", false, bR, bL, bT);
                    m.Face("base", false, bL, bR, fR, fL);
                    m.Face("right", false, fR, bR, bT, fT);
                    m.Face("left", false, bL, fL, fT, bT);
                    break;
                }
                case "3D Silindr":
                case "3D Konus":
                {
                    bool cone = _kind == "3D Konus";
                    double ry = Math.Min(Math.Max(8, d * 0.28), H / 3);
                    double r = Math.Max(5, W / 2), h = Math.Max(10, cone ? H - ry : H - 2 * ry);
                    var bot = new int[Seg]; var top = new int[Seg];
                    for (int i = 0; i < Seg; i++)
                    {
                        double t = 2 * Math.PI * i / Seg, x = r * Math.Cos(t), z = r * Math.Sin(t);
                        bot[i] = m.Add(x, -h / 2, z);
                        if (!cone) top[i] = m.Add(x, h / 2, z);
                    }
                    int apex = cone ? m.Add(0, h / 2, 0) : -1;
                    m.Face(cone ? "base" : "base", false, bot);
                    if (!cone) m.Face("top", false, Enumerable.Reverse(top).ToArray());
                    for (int i = 0; i < Seg; i++)
                    {
                        int j = (i + 1) % Seg;
                        if (cone) m.Face("body", true, bot[j], bot[i], apex);
                        else m.Face("body", true, bot[j], bot[i], top[i], top[j]);
                    }
                    break;
                }
            }
            return m;
        }

        private V3 Rot(V3 p, double cy, double sy, double cp, double sp)
        {
            double x = p.X * cy + p.Z * sy, z = -p.X * sy + p.Z * cy;
            double y = p.Y * cp - z * sp, z2 = p.Y * sp + z * cp;
            return new V3(x, y, z2);
        }

        private (double cy, double sy, double cp, double sp) Trig()
        {
            var (by, bp) = BaseView();
            double ya = (by + _yaw) * Math.PI / 180, pa = (bp + _pitch) * Math.PI / 180;
            return (Math.Cos(ya), Math.Sin(ya), Math.Cos(pa), Math.Sin(pa));
        }

        /// <summary>Modeli fırladıb ekrana proyeksiya edir; hər üzün görünüb-görünmədiyini hesablayır.</summary>
        private (Mesh mesh, Point[] scr) Project(double W, double H)
        {
            var m = BuildMesh(W, H);
            var (cy, sy, cp, sp) = Trig();
            var rv = m.V.Select(v => Rot(v, cy, sy, cp, sp)).ToArray();
            double cx = W / 2, cyy = H / 2;
            var scr = rv.Select(v => P(cx + (_flipX ? -v.X : v.X), cyy - v.Y)).ToArray();
            // Bütün fiqurlar qabarıqdır: normal mərkəzdən xaricə yönəldilir
            double mx = rv.Average(v => v.X), my = rv.Average(v => v.Y), mz = rv.Average(v => v.Z);
            foreach (var f in m.F)
            {
                var a = rv[f.Idx[0]]; var b = rv[f.Idx[1]]; var c = rv[f.Idx[2]];
                double ux = b.X - a.X, uy = b.Y - a.Y, uz = b.Z - a.Z, vx = c.X - a.X, vy = c.Y - a.Y, vz = c.Z - a.Z;
                var n = new V3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
                double fx = f.Idx.Average(i => rv[i].X), fy = f.Idx.Average(i => rv[i].Y), fz = f.Idx.Average(i => rv[i].Z);
                if (n.X * (fx - mx) + n.Y * (fy - my) + n.Z * (fz - mz) < 0) n = new V3(-n.X, -n.Y, -n.Z);
                f.N = n; f.Zc = fz; f.Vis = n.Z > 1e-6;
                f.Scr = f.Idx.Select(i => scr[i]).ToArray();
            }
            return (m, scr);
        }

        private void Draw3D(double W, double H)
        {
            if (_kind == "3D Sfera") { DrawSphere3D(W, H); return; }
            var (m, scr) = Project(W, H);

            // 1) Üzlər (rəng / dolğu): eyni üzün hissələri bir həndəsədə — tikiş xətləri görünməsin
            foreach (var g in m.F.Where(f => f.Vis).GroupBy(f => f.Id))
            {
                Brush b = null;
                if (_faces.TryGetValue(g.Key, out var fc)) { var sb = new SolidColorBrush(Color.FromArgb(128, fc.R, fc.G, fc.B)); sb.Freeze(); b = sb; }
                else if (_filled) b = _fill;
                if (b == null) continue;
                var geo = new StreamGeometry { FillRule = FillRule.Nonzero };
                using (var c = geo.Open())
                    foreach (var f in g) { c.BeginFigure(f.Scr[0], true, true); c.PolyLineTo(f.Scr.Skip(1).ToList(), true, true); }
                geo.Freeze();
                _dc.DrawGeometry(b, new Pen(b, 0.8), geo);
            }

            // 2) Tillər: hər til hansı üzlərə aiddir?
            var edges = new Dictionary<long, List<MFace>>();
            foreach (var f in m.F)
                for (int i = 0; i < f.Idx.Length; i++)
                {
                    int a = f.Idx[i], b = f.Idx[(i + 1) % f.Idx.Length];
                    long key = Math.Min(a, b) * 100000L + Math.Max(a, b);
                    if (!edges.TryGetValue(key, out var l)) edges[key] = l = new List<MFace>();
                    l.Add(f);
                }
            var solid = new List<(Point, Point)>(); var hidden = new List<(Point, Point)>();
            foreach (var kv in edges)
            {
                int a = (int)(kv.Key / 100000L), b = (int)(kv.Key % 100000L);
                var fs = kv.Value;
                bool anyVis = fs.Any(f => f.Vis);
                bool smooth = fs.Count == 2 && fs[0].Smooth && fs[1].Smooth;
                if (smooth)
                {
                    // Əyri səth: yalnız kontur (siluet) xətti çəkilir
                    if (fs[0].Vis != fs[1].Vis) solid.Add((scr[a], scr[b]));
                }
                else (anyVis ? solid : hidden).Add((scr[a], scr[b]));
            }
            foreach (var (p, q) in hidden) _dc.DrawLine(_dashPen, p, q);
            foreach (var (p, q) in solid) _dc.DrawLine(_pen, p, q);
        }

        private void DrawSphere3D(double W, double H)
        {
            double R = Math.Max(5, Math.Min(W, H) / 2);
            var c = new Point(W / 2, H / 2);
            Brush fillB = null;
            if (_faces.TryGetValue("body", out var fc)) { var sb = new SolidColorBrush(Color.FromArgb(128, fc.R, fc.G, fc.B)); sb.Freeze(); fillB = sb; }
            else if (_filled) fillB = _fill;
            _dc.DrawEllipse(fillB, _pen, c, R, R);
            var (cy, sy, cp, sp) = Trig();
            var eq = new Pen(_pen.Brush, Math.Max(1.2, _thickness * 0.65)); eq.Freeze();
            // Ekvator və bir meridian: ön yarı bütöv, arxa yarı qırıq
            for (int ring = 0; ring < 2; ring++)
            {
                Point? prev = null; bool prevFront = false;
                for (int i = 0; i <= Seg; i++)
                {
                    double t = 2 * Math.PI * i / Seg;
                    var v = ring == 0 ? new V3(R * Math.Cos(t), 0, R * Math.Sin(t)) : new V3(0, R * Math.Cos(t), R * Math.Sin(t));
                    var r = Rot(v, cy, sy, cp, sp);
                    var p = new Point(c.X + (_flipX ? -r.X : r.X), c.Y - r.Y);
                    bool front = r.Z >= 0;
                    if (prev.HasValue) _dc.DrawLine(front && prevFront ? (ring == 0 ? eq : _markPen) : _thinDash, prev.Value, p);
                    prev = p; prevFront = front;
                }
            }
            _dc.DrawEllipse(_pen.Brush, null, c, 2.5, 2.5);
        }

        /// <summary>3D görünüşdə lokal nöqtənin düşdüyü üz (ən öndəki görünən üz).</summary>
        private string FaceAt3D(Point p, double W, double H)
        {
            if (_kind == "3D Sfera")
            {
                double R = Math.Max(5, Math.Min(W, H) / 2);
                return (p - new Point(W / 2, H / 2)).Length <= R ? "body" : null;
            }
            var (m, _) = Project(W, H);
            foreach (var f in m.F.Where(f => f.Vis).OrderByDescending(f => f.Zc))
                if (PointInPoly(p, f.Scr)) return f.Id;
            return null;
        }
    }
}
