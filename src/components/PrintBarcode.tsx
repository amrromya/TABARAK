import { useEffect, useRef } from "react";
import { generateAndPrintBarcode } from "../utils/directPrint";
import { useToast } from "./ui";

export interface BarcodeCard {
  id?: number;
  name: string;
  barcode: string;
  price?: number;
}

export function PrintBarcode({
  cards,
  onClose,
}: {
  cards: BarcodeCard[];
  storeName: string;
  onClose: () => void;
}) {
  const startedRef = useRef(false);
  const notify = useToast();

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (cards.length === 0) {
      onClose();
      return;
    }

    const printAll = async () => {
      let done = 0;
      let failed = 0;
      try {
        for (const card of cards) {
          try {
            await generateAndPrintBarcode({
              id: card.id ?? 0,
              name: card.name,
              barcode: card.barcode,
              sell_price: card.price ?? 0,
              quantity: 1,
            });
            done++;
          } catch (err) {
            failed++;
            console.error("Barcode print failed:", err);
          }
        }
        if (failed === 0) {
          notify(`تمت طباعة ${done} من ${cards.length} باركود ✓`, "success");
        } else {
          notify(`تمت ${done} من ${cards.length} — فشلت ${failed} ❌`, "error");
        }
      } finally {
        onClose();
      }
    };

    printAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
