using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>
    /// Seçilmiş fiqurun üstündə dizayn:
    ///   • ✚ tutacağı (üstdə) — fiquru köçürmək.
    ///   • Gövdəni (içini) dartmaq — fiquru fırlatmaq: 3D-də sağa/sola=yaw, yuxarı/aşağı=pitch (360°);
    ///     2D-də müstəvidə dönmə.
    ///   • Ölçü — InkCanvas-ın öz künc tutacaqları ilə (kənarlar adorner-dən kənarda qalır).
    /// </summary>
    public sealed class ShapeAdorner : Adorner
    {
        private readonly ShapeElement _shape;
        private readonly Board _board;
        private int _mode;            // 0=yox, 1=köçür, 2=fırlat
        private Point _start;         // fırlatma üçün adorner-lokal başlanğıc
        private Point _startInk;      // köçürmə üçün InkCanvas-lokal başlanğıc
        private double _yaw0, _pitch0, _rot0;
        private double _bx, _by;      // köçürmədən əvvəlki mövqe
        private ShapeState _before;
        /// <summary>Fiqur əllə fırladılanda (panel bucaq göstəricisini yeniləsin).</summary>
        public static event Action Rotated;
        private static readonly Typeface IconFace = new Typeface("Segoe UI Symbol");

        private const double HandleDy = -34;   // ✚ tutacağının fiqurun üstündən məsafəsi
        private const double HandleR = 14;      // tutacaq dairəsinin radiusu
        private const double HitPad = 8;        // toxunmaq üçün əlavə sahə
        private const double Inset = 12;        // fırlatma sahəsi kənarlardan bu qədər içəridə (ölçü tutacaqları üçün)

        public ShapeAdorner(ShapeElement shape, Board board) : base(shape)
        {
            _shape = shape;
            _board = board;
            IsHitTestVisible = true;
            Cursor = Cursors.SizeAll;
            _shape.SizeChanged += OnShapeChanged;
        }

        private void OnShapeChanged(object sender, SizeChangedEventArgs e) => InvalidateVisual();

        /// <summary>Adorner layer-dən silinməzdən əvvəl hadisədən çıxır (yaddaş sızmasın).</summary>
        public void Detach() => _shape.SizeChanged -= OnShapeChanged;

        private Point Handle => new Point(_shape.ActualWidth / 2, HandleDy);
        private bool Has3D => _shape.Is3D;

        private bool InBody(Point p)
        {
            double w = _shape.ActualWidth, h = _shape.ActualHeight;
            return p.X > Inset && p.X < w - Inset && p.Y > Inset && p.Y < h - Inset;
        }

        protected override void OnRender(DrawingContext dc)
        {
            double w = Math.Max(4, _shape.ActualWidth);
            var top = new Point(w / 2, 0);
            var hp = Handle;
            var line = new Pen(Brushes.DodgerBlue, 1.5); line.Freeze();
            dc.DrawLine(line, top, hp);
            var edge = new Pen(Brushes.White, 1.5); edge.Freeze();
            dc.DrawEllipse(Brushes.DodgerBlue, edge, hp, HandleR, HandleR);
            try
            {
                var ft = new FormattedText("✛", CultureInfo.InvariantCulture, FlowDirection.LeftToRight, IconFace, 16, Brushes.White, 1.0);
                dc.DrawText(ft, new Point(hp.X - ft.Width / 2, hp.Y - ft.Height / 2));
            }
            catch { }
        }

        // ✚ tutacağı və gövdə-interyeri klik tutsun; kənar/künclər InkCanvas-a (ölçü) keçsin.
        protected override HitTestResult HitTestCore(PointHitTestParameters hitTestParameters)
        {
            var pt = hitTestParameters.HitPoint;
            if ((pt - Handle).Length <= HandleR + HitPad) return new PointHitTestResult(this, pt);
            if (InBody(pt)) return new PointHitTestResult(this, pt);
            return null;
        }

        protected override void OnMouseLeftButtonDown(MouseButtonEventArgs e)
        {
            var pos = e.GetPosition(this);
            if ((pos - Handle).Length <= HandleR + HitPad)
            {
                _mode = 1;
                _startInk = e.GetPosition(_board.Ink);
                _bx = InkCanvas.GetLeft(_shape); if (double.IsNaN(_bx)) _bx = 0;
                _by = InkCanvas.GetTop(_shape); if (double.IsNaN(_by)) _by = 0;
            }
            else if (InBody(pos))
            {
                _mode = 2;
                _start = pos;
                _yaw0 = _shape.Yaw; _pitch0 = _shape.Pitch; _rot0 = _shape.Rotate;
                _before = _shape.GetState();
            }
            else return;
            CaptureMouse();
            e.Handled = true;
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (_mode == 1)
            {
                var p = e.GetPosition(_board.Ink);
                InkCanvas.SetLeft(_shape, _bx + (p.X - _startInk.X));
                InkCanvas.SetTop(_shape, _by + (p.Y - _startInk.Y));
            }
            else if (_mode == 2)
            {
                var v = e.GetPosition(this) - _start;
                if (Has3D)
                {
                    // Sağa-sola dartmaq — sola/sağa fırlanma, yuxarı-aşağı — yuxarı/aşağı fırlanma (360°)
                    _shape.Yaw = Snap(_yaw0 + v.X * 0.6);
                    _shape.Pitch = Snap(_pitch0 + v.Y * 0.6);
                }
                else
                {
                    _shape.Rotate = Snap(Norm180(_rot0 + (v.X + v.Y) * 0.6));
                }
                Rotated?.Invoke();
            }
            else return;
            e.Handled = true;
        }

        protected override void OnMouseLeftButtonUp(MouseButtonEventArgs e)
        {
            if (_mode == 0) return;
            int mode = _mode;
            _mode = 0;
            ReleaseMouseCapture();
            if (mode == 1)
            {
                double ax = InkCanvas.GetLeft(_shape); if (double.IsNaN(ax)) ax = 0;
                double ay = InkCanvas.GetTop(_shape); if (double.IsNaN(ay)) ay = 0;
                _board.PushMoveUndo(_shape, new Point(_bx, _by), new Point(ax, ay));
            }
            else if (mode == 2)
            {
                var after = _shape.GetState();
                if (Math.Abs(after.Rotate - _before.Rotate) > 0.001 || Math.Abs(after.Yaw - _before.Yaw) > 0.001 || Math.Abs(after.Pitch - _before.Pitch) > 0.001)
                    _board.PushShapeUndo(_shape, _before, after);
            }
            InvalidateVisual();
            e.Handled = true;
        }

        private static double Norm180(double a)
        {
            while (a > 180) a -= 360;
            while (a < -180) a += 360;
            return a;
        }

        private static double Snap(double a)
        {
            a = Math.Round(a);
            double m = ((a % 15) + 15) % 15;
            return (m < 2 || m > 13) ? Math.Round(a / 15) * 15 : a;
        }
    }
}
