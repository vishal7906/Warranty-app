import { useState } from 'react';

import { CategoryTray } from '@/components/category-tray';
import { CategoryGlyph } from '@/components/warranty/category-tile';
import { FieldButton, haptics } from '@/design';

/** The purchase form's category: a field that opens the category tray. */
export function CategoryField({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (category: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  // Counts picks, so the glyph moves for a pick but not when a saved one loads.
  const [picks, setPicks] = useState(0);
  return (
    <>
      <FieldButton
        label="Category"
        value={value}
        placeholder="Choose a category"
        leading={value ? <CategoryGlyph category={value} size={22} playKey={picks} playOnMount={picks > 0} /> : undefined}
        onPress={() => setOpen(true)}
      />
      <CategoryTray
        visible={open}
        onClose={() => setOpen(false)}
        value={value}
        onSelect={(category) => {
          haptics.selection();
          setPicks((n) => n + 1);
          onChange(category);
          setOpen(false);
        }}
      />
    </>
  );
}
