import { StyleSheet, View } from 'react-native';

import { Icon, Txt, radius, usePalette } from '@/design';
import type { ExtractionField } from '@/features/receipts/extract';
import type { ScanOutcome } from '@/features/receipts/scan';

const FIELD_LABELS: Record<ExtractionField, string> = {
  product_name: 'product',
  brand: 'brand',
  price: 'price',
  currency: 'currency',
  purchase_date: 'date',
  seller: 'seller',
  warranty_months: 'warranty',
  invoice_number: 'invoice no.',
  serial_number: 'serial no.',
};

function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items.join('');
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * Reports what the scan managed to read. Extraction is a set of heuristics over
 * OCR text and gets things wrong, so this is deliberately explicit about the
 * values being guesses the user is expected to check. A green tick when it
 * filled something in; otherwise it stays neutral, since the form still works.
 */
export function ExtractionSummary({ outcome }: { outcome: ScanOutcome | null }) {
  const p = usePalette();
  if (!outcome) return null;

  const { title, body, filled } = describe(outcome);

  return (
    <View style={[styles.card, { backgroundColor: p.well }]} accessible accessibilityLabel={`${title}. ${body}`}>
      <Icon name={filled ? 'checkCircle' : 'info'} size={20} color={filled ? p.ok : p.ink3} strokeWidth={1.8} />
      <View style={styles.text}>
        <Txt variant="bodyStrong">{title}</Txt>
        <Txt variant="footnote" tone="ink2">
          {body}
        </Txt>
      </View>
    </View>
  );
}

function describe(outcome: ScanOutcome): { title: string; body: string; filled: boolean } {
  if (outcome.status === 'extracted') {
    const fields = outcome.extraction.filled.map((field) => FIELD_LABELS[field]);
    return {
      title: `Filled in ${fields.length} ${fields.length === 1 ? 'field' : 'fields'}`,
      body: `Read the ${joinWithAnd(fields)} off your receipt. Give them a quick check before saving.`,
      filled: true,
    };
  }

  if (outcome.status === 'nothing-found') {
    return {
      title: 'Nothing readable found',
      body: "The text couldn't be made out. A flatter, brighter photo usually scans better. Your receipt is still attached, so just fill in the details below.",
      filled: false,
    };
  }

  return { title: "Couldn't scan this receipt", body: outcome.reason, filled: false };
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
