import { Menu, type MenuAction, type MenuAnchor, haptics } from '@/design';
import { pickPhoto, type PhotoSource } from '@/features/photos/api';
import type { PickedReceipt } from '@/features/receipts/pick';
import { errorMessage, logError } from '@/lib/errors';

/**
 * Where a photo comes from, opened from the photo itself: the camera or the
 * library, and, where a photo may be taken away, Remove.
 */
export function PhotoMenu({
  anchor,
  align,
  onRemove,
  onClose,
  onPicked,
  onError,
}: {
  anchor: MenuAnchor | null;
  align?: 'start' | 'center';
  /** Given, the menu offers Remove. */
  onRemove?: () => void;
  onClose: () => void;
  /** With the chosen photo. Not called when the user cancels the picker. */
  onPicked: (file: PickedReceipt) => void;
  /** Why the picker couldn't open. */
  onError: (message: string) => void;
}) {
  const actions: MenuAction[] = [
    { key: 'camera', label: 'Take a photo', icon: 'camera' },
    { key: 'library', label: 'Choose from library', icon: 'image' },
  ];
  if (onRemove)
    actions.push({
      key: 'remove',
      label: 'Remove photo',
      icon: 'trash',
      destructive: true,
    });

  async function select(key: string) {
    if (key === 'remove') return onRemove?.();
    try {
      const file = await pickPhoto(key as PhotoSource);
      if (file) onPicked(file);
    } catch (cause) {
      haptics.error();
      logError('photo-source', cause);
      onError(errorMessage(cause));
    }
  }

  return <Menu anchor={anchor} actions={actions} align={align} onClose={onClose} onSelect={(key) => void select(key)} />;
}
