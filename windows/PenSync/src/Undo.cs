using System;
using System.Collections.Generic;

namespace PenSync
{
    /// <summary>Geri al / İrəli al əməliyyatı.</summary>
    public sealed class UndoAction
    {
        public readonly Action Undo;
        public readonly Action Redo;
        /// <summary>Eyni açarlı ardıcıl dəyişikliklər (məs. slayder dartmaq) bir addımda birləşir.</summary>
        public object MergeKey;
        public object Tag;

        public UndoAction(Action undo, Action redo, object mergeKey = null)
        {
            Undo = undo; Redo = redo; MergeKey = mergeKey;
        }
    }

    public sealed class UndoManager
    {
        private readonly List<UndoAction> _undo = new List<UndoAction>();
        private readonly List<UndoAction> _redo = new List<UndoAction>();
        private List<UndoAction> _group;
        private int _groupDepth;
        private const int Limit = 300;

        /// <summary>Geri al tətbiq olunarkən yeni dəyişikliklər qeydə alınmasın.</summary>
        public bool IsApplying { get; private set; }

        public event Action Changed;

        public bool CanUndo => _undo.Count > 0;
        public bool CanRedo => _redo.Count > 0;

        public void Push(UndoAction a)
        {
            if (IsApplying || a == null) return;
            if (_group != null) { _group.Add(a); return; }

            if (a.MergeKey != null && _undo.Count > 0 && Equals(_undo[^1].MergeKey, a.MergeKey))
            {
                // Birləşdir: köhnənin "undo"-su + yeninin "redo"-su
                var prev = _undo[^1];
                _undo[^1] = new UndoAction(prev.Undo, a.Redo, a.MergeKey) { Tag = prev.Tag };
            }
            else
            {
                _undo.Add(a);
                if (_undo.Count > Limit) _undo.RemoveAt(0);
            }
            _redo.Clear();
            Changed?.Invoke();
        }

        /// <summary>Birləşmə zəncirini qırır (növbəti dəyişiklik ayrıca addım olacaq).</summary>
        public void BreakMerge()
        {
            if (_undo.Count > 0) _undo[^1].MergeKey = null;
        }

        public void BeginGroup()
        {
            if (_groupDepth++ == 0) _group = new List<UndoAction>();
        }

        public void EndGroup()
        {
            if (_groupDepth == 0) return;
            if (--_groupDepth > 0) return;
            var g = _group;
            _group = null;
            if (g == null || g.Count == 0) return;
            if (g.Count == 1) { Push(g[0]); return; }
            Push(new UndoAction(
                () => { for (int i = g.Count - 1; i >= 0; i--) g[i].Undo(); },
                () => { foreach (var x in g) x.Redo(); }));
        }

        public void Undo()
        {
            if (_undo.Count == 0) return;
            var a = _undo[^1];
            _undo.RemoveAt(_undo.Count - 1);
            Apply(a.Undo);
            _redo.Add(a);
            Changed?.Invoke();
        }

        public void Redo()
        {
            if (_redo.Count == 0) return;
            var a = _redo[^1];
            _redo.RemoveAt(_redo.Count - 1);
            Apply(a.Redo);
            _undo.Add(a);
            Changed?.Invoke();
        }

        /// <summary>Sonuncu addım verilmiş Tag-ə aiddirsə onu atır (məs. boş qalan mətn qutusu).</summary>
        public bool DiscardLastIfTag(object tag)
        {
            if (_undo.Count > 0 && ReferenceEquals(_undo[^1].Tag, tag))
            {
                _undo.RemoveAt(_undo.Count - 1);
                Changed?.Invoke();
                return true;
            }
            return false;
        }

        public void Clear()
        {
            _undo.Clear(); _redo.Clear();
            Changed?.Invoke();
        }

        private void Apply(Action a)
        {
            IsApplying = true;
            try { a(); }
            catch (Exception ex) { Log.Error("Undo.Apply", ex); }
            finally { IsApplying = false; }
        }
    }
}
