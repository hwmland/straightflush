import { useState } from "react";
import "./CreateSessionDialog.css";

interface Props {
  cards: string[];
  onSave: (cards: string[]) => void;
  onClose: () => void;
}

function EditCardsDialog({ cards, onSave, onClose }: Props) {
  const [values, setValues] = useState<string[]>(() => cards.filter((c) => c !== "?"));

  const getDuplicateIndices = (vals: string[]): Set<number> => {
    const seen = new Map<string, number>();
    const dupes = new Set<number>();
    vals.forEach((v, i) => {
      const trimmed = v.trim();
      if (!trimmed) return;
      if (seen.has(trimmed)) {
        dupes.add(seen.get(trimmed)!);
        dupes.add(i);
      } else {
        seen.set(trimmed, i);
      }
    });
    return dupes;
  };

  const duplicates = getDuplicateIndices(values);

  const handleChange = (index: number, value: string) => {
    const next = [...values];
    next[index] = value;
    setValues(next);
  };

  const handleRemove = (index: number) => {
    setValues(values.filter((_, i) => i !== index));
  };

  const handleAdd = () => {
    setValues([...values, ""]);
  };

  const handleSave = () => {
    const cleaned = values.map((v) => v.trim()).filter(Boolean);
    onSave([...cleaned, "?"]);
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-card">
        <h2>Edit Cards</h2>
        <div className="edit-cards-list">
          {values.map((v, i) => (
            <div key={i} className="edit-cards-row">
              <input
                type="text"
                value={v}
                onChange={(e) => handleChange(i, e.target.value)}
                className={duplicates.has(i) ? "input--duplicate" : ""}
                placeholder="Card value"
              />
              <button
                type="button"
                className="edit-cards-remove"
                onClick={() => handleRemove(i)}
                title="Remove"
              >
                &#10005;
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="edit-cards-add" onClick={handleAdd}>
          + Add card
        </button>
        <p className="edit-cards-info">? is always included as the last card</p>
        {duplicates.size > 0 && (
          <p className="edit-cards-warn">Duplicate values will be merged on save</p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default EditCardsDialog;
