// Synced into the parent app's Web Pixel Extension like the other modules here,
// and called from pixel-registry.ts — it must NOT call `register()` itself.
//
// BXGY tags every line it adds with one `_cro_data` JSON property
// (`share-extensions/base/bxgy/cart.js`), the same property the cart-transform
// function reads. The function merges an offer's lines into one parent line, so
// at checkout the attribution sits on that line's `lineComponents[]`, exactly as
// in mix-match-pixel.ts.
//
// Everything past attribution — transport, payload shape, both event
// subscriptions — lives in ./core.

import { registerCheckoutPixel } from "./core";
import type { CroGroup, PixelApi, TrackedLine } from "./core";

const EXTENSION_TYPE = "cro_bxgy";
const BXGY_LINE_TYPE = "bxgy";

type CroLineAttribution = { ruleId: string; ruleName?: string; sign?: string };

type CheckoutLine = {
    properties?: { key: string; value: string }[];
    lineComponents?: CheckoutLine[];
    finalLinePrice: TrackedLine["finalLinePrice"];
    quantity?: number;
    variant: unknown;
};

/** Lines added before the widget stamped `ext` carry only `type: "bxgy"`, so
 * either one marks a BXGY line.
 *
 * `bundle` is minted fresh on every add-to-cart (`newBundleInstanceId`), so it
 * serves as the line's `sign` for the `checkout_started` dedupe in ./core: a
 * reload of the same checkout keeps it, while adding the same offer and
 * variants again changes it and reports again. */
const parseCroAttribution = (line: CheckoutLine): CroLineAttribution | null => {
    const property = (line.properties ?? []).find((entry) => entry.key === "_cro_data");
    if (!property?.value) return null;

    try {
        const parsed = JSON.parse(property.value) as { type?: string; ext?: string; campaign?: string; name?: string; bundle?: string };
        const isBxgyLine = parsed.ext === EXTENSION_TYPE || (!parsed.ext && parsed.type === BXGY_LINE_TYPE);
        if (!isBxgyLine || !parsed.campaign) return null;
        return { ruleId: parsed.campaign, ruleName: parsed.name, sign: parsed.bundle };
    } catch {
        return null;
    }
};

const trackableLines = (line: CheckoutLine): CheckoutLine[] => {
    const components = line.lineComponents ?? [];
    return components.length ? components : [line];
};

const groupLines = (lines: CheckoutLine[]): Map<string, CroGroup> => {
    const byRule = new Map<string, CroGroup>();

    for (const line of lines ?? []) {
        for (const source of trackableLines(line)) {
            const attribution = parseCroAttribution(source);
            if (!attribution) continue;

            const group = byRule.get(attribution.ruleId) ?? { extensionType: EXTENSION_TYPE, ruleName: attribution.ruleName, lines: [] as TrackedLine[] };
            group.lines.push({ finalLinePrice: source.finalLinePrice, quantity: source.quantity ?? 0, variant: source.variant, sign: attribution.sign });
            byRule.set(attribution.ruleId, group);
        }
    }
    return byRule;
};

export function registerBxgyPixel(api: PixelApi) {
    registerCheckoutPixel(api, {
        label: "BXGY Pixel",
        layoutId: "cro-bxgy",
        groupLines,
    });
}
