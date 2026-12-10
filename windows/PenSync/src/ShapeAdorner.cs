using System;
using System.Globalization;
using System.Windows;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Media;

namespace PenSync
{
    /// <summary>
    /// Seçilmiş fiqurun üstündə sürüklənə bilən fırlatma tutacağı (↻).
    /// Mausla/qələmlə tutub fiquru fəza fiquru kimi 360° fırlatmağa imkan verir.
    /// Ölçünü dəyişmək InkCanvas-ın öz künc tutacaqları ilə işləyir.
    /// </summary>
    public sealed class ShapeAdorner : Adorner
    {
        private readonly ShapeElement _shape;
        private readonly Board _board;
        private bool _dragging, _drag3d;
        private Point _start;
        private double _yaw0, _pitch0;
        /// <summary>Fiqur əllə fırladılanda (panel bucaq göstəricisini yeniləsin).</summary>
        public static event Action Rotated;
        private ShapeState _before;
        private static readonly Typeface IconFace = new Typeface("Segoe UI Symbol");

        private const double HandleDy = -34;   // tutacağın fiqurun üstündən məsafəsi
        private const double HandleR = 13;     // tutacaq dairəsinin radiusu
        private const double HitPad = 10;       // toxunmaq üçün əlavə sahə

        public ShapeAdorner(ShapeElement shape, Board board) : base(shape)
        {
            _shape = shape;
            _board = board;
            IsHitTestVisible = true;
            Cursor = Cursors.Hand;
            _shape.SizeChanged += OnShapeChanged;
        }

        private void OnShapeChanged(object sender, SizeChangedEventArgs e) => InvalidateVisual();

        /// <summary>Adorner layer-dən silinməzdən əvvəl hadisədən çıxır (yaddaş sızmasın).</summary>
        public void Detach() => _shape.SizeChanged -= OnShapeChanged;

        private Point Handle => new Point(_shape.ActualWidth / 2, HandleDy);
        /// <summary>3D tutacaq (yalnız 3D fiqurlarda): fiqurun altında — dartdıqca fəzada fırlanır.</summary>
        private Point Handle3D => new Point(_shape.ActualWidth / 2, _shape.ActualHeight - HandleDy);
        private bool Has3D => _shape.Is3D;
        private Point Center => new Point(_shape.ActualWidth / 2, _shape.ActualHeight / 2);

        protected override void OnRender(DrawingContext dc)
        {
            double w = Math.Max(4, _shape.ActualWidth);
            var top = new Point(w / 2, 0);
            var hp = Handle;
            var line = new Pen(Brushes.DodgerBlue, 1.5); line.Freeze();
            dc.DrawLine(line, top, hp);
            var edge = new Pen(Brushes.Black, 1.2); edge.Freeze();
            dc.DrawEllipse(Brushes.Gold, edge, hp, HandleR, HandleR);
            try
            {
                var ft = new FormattedText("↻", CultureInfo.InvariantCulture, FlowDirection.LeftToRight, IconFace, 15, Brushes.Black, 1.0);
                dc.DrawText(ft, new Point(hp.X - ft.Width / 2, hp.Y - ft.Height / 2));
            }
            catch { }
            if (Has3D)
            {
                var h3 = Handle3D;
                dc.DrawLine(line, new Point(w / 2, Math.Max(4, _shape.ActualHeight)), h3);
                dc.DrawEllipse(Brushes.DeepSkyBlue, edge, h3, HandleR, HandleR);
                try
                {
                    var ft3 = new FormattedText("3D", CultureInfo.InvariantCulture, FlowDirection.LeftToRight, new Typeface("Segoe UI"), 10, Brushes.Black, 1.0);
                    dc.DrawText(ft3, new Point(h3.X - ft3.Width / 2, h3.Y - ft3.Height / 2));
                }
                catch { }
            }
        }

        // Yalnız tutacaq dairəsi klik tutsun — qalan yerə kliklər fiqura/InkCanvas-a keçsin
        protected override HitTestResult HitTestCore(PointHitTestParameters hitTestParameters)
        {
            var pt = hitTestParameters.HitPoint;
            if ((pt - Handle).Length <= HandleR + HitPad) return new PointHitTestResult(this, pt);
            if (Has3D && (pt - Handle3D).Length <= HandleR + HitPad) return new PointHitTestResult(this, pt);
            return null;
        }

        protected override void OnMouseLeftButtonDown(MouseButtonEventArgs e)
        {
            var pos = e.GetPosition(this);
            _drag3d = Has3D && (pos - Handle3D).Length <= HandleR + HitPad;
            if (!_drag3d && (pos - Handle).Length > HandleR + HitPad) return;
            _dragging = true;
            _start = pos; _yaw0 = _shape.Yaw; _pitch0 = _shape.Pitch;
            _before = _shape.GetState();
            CaptureMouse();
            e.Handled = true;
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (!_dragging) return;
            if (_drag3d)
            {
                // Sağa-sola dartmaq — sola/sağa fırlanma, yuxarı-aşağı — yuxarı/aşağı fırlanma (360°)
                var v = e.GetPosition(this) - _start;
                _shape.Yaw = Snap(_yaw0 + v.X * 0.6);
                _shape.Pitch = Snap(_pitch0 + v.Y * 0.6);
            }
            else RotateTo(e.GetPosition(this));
            Rotated?.Invoke();
            e.Handled = true;
        }

        protected override void OnMouseLeftButtonUp(MouseButtonEventArgs e)
        {
            if (!_dragging) return;
            _dragging = false;
            ReleaseMouseCapture();
            var after = _shape.GetState();
            if (Math.Abs(after.Rotate - _before.Rotate) > 0.001 || Math.Abs(after.Yaw - _before.Yaw) > 0.001 || Math.Abs(after.Pitch - _before.Pitch) > 0.001)
                _board.PushShapeUndo(_shape, _before, after);
            InvalidateVisual();
            e.Handled = true;
        }

        private static double Snap(double a)
        {
            a = Math.Round(a);
            double m = ((a % 15) + 15) % 15;
            return (m < 2 || m > 13) ? Math.Round(a / 15) * 15 : a;
        }

        private void RotateTo(Point p)
        {
            var c = Center;
            double ang = Math.Atan2(p.Y - c.Y, p.X - c.X) * 180 / Math.PI + 90;
            ang = Math.Round(ang);
            while (ang > 180) ang -= 360;
            while (ang < -180) ang += 360;
            // Sərbəst 360°; yalnız 15°-lik işarələrə çox yaxın olanda yüngül yapışma
            double m = ((ang % 15) + 15) % 15;
            if (m < 2 || m > 13) ang = Math.Round(ang / 15) * 15;
            _shape.Rotate = ang;
        }
    }
}
