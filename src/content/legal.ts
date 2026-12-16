export const SUPPORT_EMAIL = "esim2you@uplisoft.com";

export type LegalSection = {
  title: string;
  paragraphs: string[];
};

export type LegalDocument = {
  title: string;
  lastUpdated: string;
  sections: LegalSection[];
};

export const termsDocument = {
  title: "Terms of Service",
  lastUpdated: "December 9, 2026",
  sections: [
    {
      title: "Agreement",
      paragraphs: [
        'By creating an account or using eSIM2you ("the App"), you agree to these Terms. If you do not agree, do not use the App. We may update these Terms; continued use after changes means you accept the revised Terms.'
      ]
    },
    {
      title: "The service",
      paragraphs: [
        "eSIM2you helps you discover, purchase, activate, and manage prepaid mobile data plans using compatible eSIM-capable devices. Plans are provided by third-party mobile operators or aggregators we integrate with. Availability, coverage, speeds, and pricing depend on those networks and may change without notice."
      ]
    },
    {
      title: "Eligibility & accounts",
      paragraphs: [
        "You must be able to form a binding contract in your jurisdiction, typically 18 or older. You agree to provide accurate information, including phone number verification via OTP where required, and to keep your device and passcodes secure. You are responsible for activity under your account except where prohibited by law."
      ]
    },
    {
      title: "Acceptable use",
      paragraphs: [
        "Do not misuse the App, including fraud, interfering with systems, reverse engineering where prohibited, reselling access without authorization, or violating export or sanctions laws. We may suspend or terminate access for violations or risk to users or partners."
      ]
    },
    {
      title: "Fees & purchases",
      paragraphs: [
        "Prices shown at checkout are determined when you pay. Taxes or carrier fees may apply. On the website, plan purchases collect card details in the checkout form; the card is encrypted in your browser by Pokpay before it is sent, and eSIM2you does not store your card number, expiry, or security code. Some other payments (such as top-ups) may still use Pokpay's hosted payment page. Unless stated otherwise, plans are prepaid and non-refundable once activated or delivered according to the plan's terms. Chargebacks or payment disputes may affect your ability to use the service."
      ]
    },
    {
      title: "Connectivity disclaimer",
      paragraphs: [
        "Mobile data depends on operator networks, roaming arrangements, device compatibility, local regulation, and radio conditions. We do not guarantee uninterrupted service, specific speeds, or coverage in every location."
      ]
    },
    {
      title: "Intellectual property",
      paragraphs: [
        "The App, branding, and content are owned by eSIM2you or licensors and protected by applicable laws. You receive a limited, revocable license to use the App for personal, non-commercial use unless otherwise agreed."
      ]
    },
    {
      title: "Limitation of liability",
      paragraphs: [
        "To the maximum extent permitted by law, eSIM2you is not liable for indirect, incidental, special, consequential, or punitive damages, or loss of profits, data, or goodwill arising from use of the App or third-party connectivity services. Some jurisdictions do not allow certain limitations; in those cases our liability is limited to the fullest extent permitted."
      ]
    },
    {
      title: "Referral program",
      paragraphs: [
        "When you invite a friend with your referral code or link, your friend gets 10% off their first purchase, and you earn cashback of 10% of what your friend paid. Your friend's discount is limited by our minimum price for each plan. These are the current default amounts. They may change.",
        "You earn one reward per invited friend. The reward applies only to that friend's first purchase. Later purchases by the same friend earn nothing.",
        "Your cashback becomes usable 7 days after your friend's payment. Until then, it is pending.",
        "Usable cashback is added to your eSIM2you credit. Credit has no cash value. You cannot withdraw, transfer, or exchange it for money.",
        "You can use credit to pay for up to 50% of a purchase's list price. You pay the rest with another payment method.",
        "Credit expires 12 months after it becomes usable. Expired credit is removed from your balance.",
        "We cancel a referral and remove its credit if the friend's purchase is refunded. We also cancel referrals that we find to be abusive, such as fake accounts or referring yourself.",
        "eSIM2you can change or end the referral program at any time. The amounts and periods in this section may change."
      ]
    },
    {
      title: "Contact",
      paragraphs: [`Questions about these Terms: contact support through channels provided in the App or at ${SUPPORT_EMAIL}.`]
    }
  ]
} satisfies LegalDocument;

export const policyDocument = {
  title: "Privacy Policy",
  lastUpdated: "November 10, 2026",
  sections: [
    {
      title: "Overview",
      paragraphs: [
        'eSIM2you ("we", "us") respects your privacy. This Policy describes how we collect, use, store, and share personal information when you use our website, mobile application, and related services to browse, purchase, activate, and manage prepaid travel eSIM data plans.'
      ]
    },
    {
      title: "Information we collect",
      paragraphs: [
        "Account & verification: phone number, one-time passcodes, email, and related authentication signals needed to secure your account.",
        "Profile & usage: app and website interactions, device type, OS version, app version, diagnostics, and crash data to keep the service reliable.",
        "Billing address: the name, address, email, and phone number you provide for receipts and payment verification.",
        "Transaction data: plan purchases, payment references, amounts, currency, payment status, activation timestamps, and carrier identifiers needed to deliver connectivity. On website plan checkout, card number, expiry, and security code are entered in the checkout form and encrypted in your browser by Pokpay before transmission; eSIM2you does not store those card details.",
        "Support communications: messages you send to support and metadata needed to respond.",
        "Optional biometrics: if you enable device biometrics, biometric templates stay on your device; we do not receive your raw biometric data."
      ]
    },
    {
      title: "How we use information",
      paragraphs: [
        "We use personal data to provide and improve the App and website; verify identity; process purchases and activations; detect fraud and abuse; comply with law; communicate service messages; and analyze aggregated usage to improve performance and features. We do not sell your personal information."
      ]
    },
    {
      title: "Cookies and similar technologies",
      paragraphs: [
        "The website uses a strictly necessary first-party cookie to remember your privacy choices. Optional analytics cookies and similar technologies are disabled unless you enable Analytics. Optional advertising technologies from Google Ads and Meta are disabled unless you enable Marketing.",
        "Separately from those optional categories, we use Ahrefs Web Analytics to count visits to the public website, and two anonymous checkout events (checkout started and purchase completed, with only the plan and price). According to Ahrefs, it sets no cookies and does not identify individual visitors, so it runs without a consent choice.",
        "You can accept all optional categories, reject them, or choose categories individually in the Privacy choices dialog. You can change or withdraw your choices at any time using the Privacy choices link in the website footer. Our consent record includes the consent version and timestamp so we can respect changes to this policy."
      ]
    },
    {
      title: "Usage data and analytics",
      paragraphs: [
        "We collect usage data to see which screens are used, which searches people make, where people stop during checkout, and which promotions and notifications work. This covers screens viewed, search text (with personal details removed), checkout steps, payment failures (we record the payment method and a general reason, never card data), promotion views and taps, and notification opens.",
        "We estimate your location from your network, not GPS. This gives an approximate location (country, region, city) that can be wrong, for example when you are roaming. We do not store your IP address, and we do not store precise coordinates or postal codes.",
        "When you are signed in, usage data is linked to your account. Otherwise it is linked to a random identifier stored on your device. We keep usage data for 13 months, then delete it. Usage data is deleted with your account.",
        "On the website, usage data is collected only if you enable Analytics in the Privacy choices dialog. In the app, you control it with the Share usage data switch in Profile.",
        "Where the law requires consent, we rely on your consent. Otherwise we rely on our legitimate interest in improving the service and its promotions."
      ]
    },
    {
      title: "Sharing",
      paragraphs: [
        "We share information with mobile operators and technical partners as needed to provision data plans; with Pokpay, our payment processor, which encrypts and processes card details to take payment; with infrastructure, analytics, and advertising providers when you enable the relevant optional category and under contracts that limit use; and when required by law, court order, or to protect rights and safety. If eSIM2you is involved in a merger or acquisition, information may transfer subject to this Policy or equivalent protections."
      ]
    },
    {
      title: "Retention",
      paragraphs: [
        "We retain data only as long as needed for the purposes above, legal obligations, dispute resolution, and enforcing agreements. Retention periods vary by data category and jurisdiction."
      ]
    },
    {
      title: "Security",
      paragraphs: [
        "We use administrative, technical, and organizational measures designed to protect personal information. On website plan checkout, card details are encrypted in your browser by Pokpay before they leave your device and are not stored by eSIM2you. No method of transmission or storage is completely secure; use strong device passcodes and keep your OS updated."
      ]
    },
    {
      title: "Your choices & rights",
      paragraphs: [
        "Depending on where you live, you may have rights to access, correct, delete, or export personal data, or to object to or restrict certain processing. Contact us to exercise rights; we may verify your request. You may disable optional analytics where the App or website provides controls."
      ]
    },
    {
      title: "International transfers",
      paragraphs: [
        "We may process data in countries where we or our partners operate. Where required, we use appropriate safeguards for cross-border transfers."
      ]
    },
    {
      title: "Children",
      paragraphs: [
        "The App and website are not directed at children under 13 or the minimum age in your region. We do not knowingly collect personal information from children; contact us if you believe we have, and we will take appropriate steps."
      ]
    },
    {
      title: "Changes",
      paragraphs: [
        "We may update this Policy and will post the new date at the top. Material changes may be communicated through the App, website, or email where appropriate."
      ]
    },
    {
      title: "Contact",
      paragraphs: [`Privacy questions or requests: use in-app or website support or contact us at ${SUPPORT_EMAIL}.`]
    }
  ]
} satisfies LegalDocument;
