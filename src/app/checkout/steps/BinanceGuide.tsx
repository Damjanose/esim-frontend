"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen, ChevronDown, Info } from "lucide-react";

type GuideShot = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

const SHOTS: Array<GuideShot | null> = [
  { src: "/images/binance-guide/step1-send.png", alt: "Binance Assets overview and Send button", width: 445, height: 900 },
  { src: "/images/binance-guide/step2-withdraw-asset.png", alt: "Binance Withdraw Asset and USDT selection", width: 794, height: 900 },
  { src: "/images/binance-guide/step3-address-network.png", alt: "Binance address and network selection", width: 900, height: 704 },
  null,
  { src: "/images/binance-guide/step5-receive-amount.png", alt: "Binance withdrawal amount and receive amount", width: 415, height: 900 },
  { src: "/images/binance-guide/step6-confirm.png", alt: "Binance confirm order withdrawal screen", width: 444, height: 900 },
  { src: "/images/binance-guide/step7-history.png", alt: "Binance withdrawal history showing TxID", width: 900, height: 611 }
];

/**
 * Collapsible walkthrough of an on-chain withdrawal in the Binance app, matching
 * mobile's BinanceGuide. Lives between Step 1 (send) and Step 2 (paste TX ID).
 */
export function BinanceGuide({ binanceNetwork }: { binanceNetwork: string }) {
  const [open, setOpen] = useState(false);

  const steps = [
    "Open the Binance app, tap Assets at the bottom, stay on Overview and tap Send.",
    'Choose "Withdraw Asset", then pick USDT from the list. Do not use "Send to Binance users" or Binance Pay.',
    "Copy the address above and paste it into the Address field.",
    `Under Network, select ${binanceNetwork}. It must match this screen exactly.`,
    'Enter the amount. Binance takes its network fee out of what you type, so increase it until "Receive amount" shows exactly the amount above.',
    'Tap Withdraw, check the Confirm order screen (network, address, amount) and slide "Slide to Confirm". Then verify with your passkey or 2FA.',
    "To get the TX ID: in Assets → Overview tap the history icon at the top right, open the Withdraw tab, tap this transfer and copy the TxID. Paste it in step 2 below."
  ];

  return (
    <div className="rounded-[20px] border border-outline/70 bg-surface p-4 sm:p-5">
      <button
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2.5 text-left"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <BookOpen aria-hidden="true" className="shrink-0 text-brandBlue" size={18} />
        <span className="flex-1 font-display text-sm font-black text-brandInk">How to pay with Binance</span>
        <ChevronDown
          aria-hidden="true"
          className={`shrink-0 text-onSurfaceVariant motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
          size={18}
        />
      </button>

      {open ? (
        <div className="mt-4 space-y-4 border-t border-outline/60 pt-4">
          {steps.map((text, index) => {
            const shot = SHOTS[index];
            const tall = shot ? shot.width < shot.height : false;
            return (
              <div className="space-y-2.5" key={index}>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brandBlue/10 text-xs font-bold text-brandBlue">
                    {index + 1}
                  </span>
                  <p className="text-sm leading-6 text-brandInk">{text}</p>
                </div>
                {shot ? (
                  <div className={`mx-auto overflow-hidden rounded-[12px] border border-outline/60 ${tall ? "max-w-[230px]" : "max-w-[360px]"}`}>
                    <Image
                      alt={shot.alt}
                      className="h-auto w-full object-contain"
                      height={shot.height}
                      src={shot.src}
                      width={shot.width}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}

          <p className="text-[11px] text-onSurfaceVariant">
            Screenshots: Binance help center. Menus may differ slightly by app version.
          </p>

          <div className="flex items-start gap-2 rounded-[12px] bg-brandBlue/10 px-3.5 py-2.5 text-xs leading-5 text-onSurfaceVariant">
            <Info aria-hidden="true" className="mt-0.5 shrink-0 text-brandBlue" size={15} />
            <span>
              Other wallets (Trust Wallet, MetaMask, OKX, Bybit) work the same way: Send or Withdraw, USDT, the same
              network, the exact amount.
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
