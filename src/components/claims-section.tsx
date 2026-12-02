import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { type StatusTone, toneColors } from '@/components/warranty/status';
import { Icon, type IconName, PressScale, ROW_PRESS_DELAY, Row, Section, Skeleton, Txt, radius, rowInset, usePalette } from '@/design';
import { useClaims } from '@/features/claims/queries';
import { CLAIM_KIND_LABEL, CLAIM_STATUS_LABEL } from '@/features/claims/schema';
import { formatDate, formatMoney } from '@/features/purchases/format';
import type { ClaimKind, ClaimRow, ClaimStatus, PurchaseRow } from '@/lib/database.types';

const TILE = 36;

/** Each kind of claim keeps its own glyph; the colour on a claim is its state, on the pill. */
const KIND_ICON: Record<ClaimKind, IconName> = {
  repair: 'hardware',
  replacement: 'exchange',
  refund: 'refund',
  service: 'tools',
};

/** A claim's state in the app's warranty colours: open is neutral, in progress amber, resolved green, rejected red. */
function claimTone(status: ClaimStatus): StatusTone {
  switch (status) {
    case 'in_progress':
      return 'warn';
    case 'resolved':
      return 'ok';
    case 'rejected':
      return 'danger';
    default:
      return 'muted';
  }
}

/** A purchase's repair, replacement, refund and service history. */
export function ClaimsSection({ purchase }: { purchase: PurchaseRow }) {
  const p = usePalette();
  const router = useRouter();
  const { data: claims, isLoading } = useClaims(purchase.id);
  const hasClaims = (claims?.length ?? 0) > 0;

  return (
    <Section
      title="Claims and service"
      inset={rowInset(TILE)}
      footer={hasClaims || isLoading ? undefined : 'If something breaks, log it here to keep the reference number, dates and cost together.'}>
      {isLoading ? (
        <View style={styles.loading}>
          <Skeleton width="40%" height={12} />
          <Skeleton width="70%" height={14} />
        </View>
      ) : null}
      {(claims ?? []).map((claim) => (
        <ClaimItem key={claim.id} claim={claim} currency={purchase.currency} />
      ))}
      <Row
        title={hasClaims ? 'Add a claim' : 'Start a claim'}
        leading={
          <View style={[styles.tile, { backgroundColor: p.accentSoft }]}>
            <Icon name="add" size={18} color={p.solid} strokeWidth={2} />
          </View>
        }
        onPress={() => router.push({ pathname: '/claim-form', params: { purchaseId: purchase.id } })}
      />
    </Section>
  );
}

function ClaimItem({ claim, currency }: { claim: ClaimRow; currency: string }) {
  const p = usePalette();
  const router = useRouter();
  const colors = toneColors(p, claimTone(claim.status));
  const details = [
    claim.reference_number ? `Ref ${claim.reference_number}` : null,
    claim.cost !== null ? formatMoney(Number(claim.cost), currency) : null,
    claim.service_center,
  ].filter(Boolean);

  return (
    <PressScale
      onPress={() => router.push({ pathname: '/claim-form', params: { purchaseId: claim.purchase_id, claimId: claim.id } })}
      scaleTo={1}
      fill={[p.well, p.fillPress]}
      pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={`${claim.issue}. ${CLAIM_KIND_LABEL[claim.kind]}, ${CLAIM_STATUS_LABEL[claim.status]}. Opened ${formatDate(claim.opened_on)}.`}
      style={styles.claim}>
      <View style={[styles.tile, { backgroundColor: p.tile }]}>
        <Icon name={KIND_ICON[claim.kind]} size={18} color={p.ink2} strokeWidth={1.6} />
      </View>
      <View style={styles.text}>
        <View style={styles.meta}>
          <View style={[styles.pill, { backgroundColor: colors.fill }]}>
            <Txt variant="captionStrong" style={{ color: colors.text }}>
              {CLAIM_STATUS_LABEL[claim.status]}
            </Txt>
          </View>
          <Txt variant="footnote" tone="ink2" numberOfLines={1} style={styles.flex}>
            {CLAIM_KIND_LABEL[claim.kind]} · {formatDate(claim.opened_on)}
          </Txt>
        </View>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {claim.issue}
        </Txt>
        {details.length ? (
          <Txt variant="footnote" tone="ink2" numberOfLines={1}>
            {details.join(' · ')}
          </Txt>
        ) : null}
      </View>
      <Icon name="forward" size={18} color={p.ink3} strokeWidth={1.8} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  loading: {
    gap: 8,
    padding: 16,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claim: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
});
