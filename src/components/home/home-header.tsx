import { StyleSheet, View } from 'react-native';

import { Avatar, PressScale, RoundButton, Txt } from '@/design';
import { useAvatarImage } from '@/features/profile/queries';

function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The home screen's top: who's signed in (tap for the profile) and the notifications bell. */
export function HomeHeader({
  name,
  hasUnread,
  onProfile,
  onBell,
}: {
  name: string;
  hasUnread: boolean;
  onProfile: () => void;
  onBell: () => void;
}) {
  const avatarImage = useAvatarImage();
  return (
    <View style={styles.root}>
      <PressScale
        onPress={onProfile}
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={`${greeting()}, ${name}. Profile`}
        style={styles.who}>
        <Avatar name={name} size={44} image={avatarImage} />
        <View style={styles.text}>
          <Txt variant="footnote" tone="ink2" numberOfLines={1}>
            {greeting()}
          </Txt>
          <Txt variant="title" numberOfLines={1}>
            {name}
          </Txt>
        </View>
      </PressScale>
      <RoundButton icon="bell" label="Notifications" onPress={onBell} badge={hasUnread} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
  },
  text: {
    flexShrink: 1,
  },
});
