/**
 * Everything editable on the website's pages, in one place.
 *
 * Each section lists its fields together with the original text. The admin builds its forms from
 * this, and the public site uses the defaults for anything that hasn't been changed. To make
 * something new editable: add a field here, then read it with useSection() in the component.
 *
 * Section options:
 *   fixed  - always shown, always in the same place (no hide switch, can't be moved)
 *   note   - a hint for the editor, e.g. where the section's list items are managed
 */

const field = (type) => (name, label, def, extra) => ({ name, label, type, def, ...extra });
const text = field("text");
const area = (name, label, def, extra) => ({ name, label, type: "textarea", rows: 3, span: 2, def, ...extra });
const lines = (name, label, def, extra) => ({ name, label, type: "lines", span: 2, def, ...extra });
const items = (name, label, fields, def, extra) => ({ name, label, type: "items", span: 2, fields, def, ...extra });
const bool = (name, label, def, extra) => ({ name, label, type: "bool", on: "Shown", off: "Hidden", def, ...extra });
const image = (name, label, def, extra) => ({ name, label, type: "image", span: 2, def, ...extra });
const icon = (name, label, def) => ({ name, label, type: "icon", span: 2, def });
const select = (name, label, options, def, extra) => ({ name, label, type: "select", options, def, ...extra });
const color = (name, label, def) => ({ name, label, type: "color", def });
const link = (name, label, def, extra) => text(name, label, def, { placeholder: "/contact or https://…", ...extra });

const eyebrow = (def) => text("eyebrow", "Small label above the title", def, { span: 2 });
const title = (def) => text("title", "Title", def);
const highlight = (def = "") => text("highlight", "Title, coloured part", def);
const body = (def = "", label = "Paragraph") => area("body", label, def);
const heading = (e, t, h = "", b = "") => [eyebrow(e), title(t), highlight(h), body(b)];

const seo = (t = "", d = "") => ({
  key: "seo", title: "Search engines & browser tab", fixed: true,
  note: "Leave empty to use the home page's.",
  fields: [text("title", "Page title", t, { span: 2 }), area("description", "Description", d, { rows: 2 })],
});
const banner = (t = "", b = "") => ({
  key: "cta", title: "Bottom banner",
  note: "Leave a field empty to use the shared banner text from Header, footer & shared.",
  fields: [text("title", "Title", t, { span: 2 }), body(b)],
});

const SERVICE_CHOICES = [
  ["custom_software", "Custom software"], ["web_mobile", "Web & mobile app"], ["ai_systems", "AI systems"],
  ["network_it", "Network & IT"], ["not_sure", "Not sure yet"],
];

export const PAGES = [
  {
    key: "global", label: "Header, footer & shared", path: "/",
    sections: [
      {
        key: "header", title: "Header & menu", fixed: true,
        fields: [
          image("logo", "Logo", "/logo.svg"),
          text("name", "Name next to the logo", "Haizo"), text("name_accent", "Name, coloured part", "Tech"),
          items("menu", "Menu", [text("label", "Text", ""), link("to", "Link", "")], [
            { label: "Our work", to: "/our-work" }, { label: "Services & Solutions", to: "/services" }, { label: "Blog", to: "/blog" },
            { label: "Careers", to: "/careers" }, { label: "About", to: "/about" },
          ]),
          text("cta_label", "Button text", "Start a project"), link("cta_to", "Button link", "/contact"),
        ],
      },
      {
        key: "footer", title: "Footer", fixed: true,
        note: "The tagline, contact details, addresses and social links come from Site settings.",
        fields: [
          items("columns", "Link columns", [
            text("title", "Column title", "", { span: 2 }),
            items("links", "Links", [text("label", "Text", ""), link("to", "Link", "")], []),
          ], [
            { title: "Company", links: [{ label: "About", to: "/about" }, { label: "Careers", to: "/careers" }, { label: "Blog", to: "/blog" }, { label: "Contact", to: "/contact" }] },
            { title: "Services", links: [
              { label: "Custom software", to: "/services/custom-software-development" },
              { label: "Web & mobile apps", to: "/services/web-mobile-application-development" },
              { label: "AI systems", to: "/services/ai-systems-integrations" },
              { label: "Network & IT", to: "/services/network-services-it-solutions" },
              { label: "Solutions", to: "/services#solutions" },
            ] },
            { title: "Our work", links: [{ label: "Client work", to: "/our-work#client-work" }, { label: "FlokWave", to: "/our-work/flokwave" }, { label: "EjectSite", to: "/our-work/ejectsite" }] },
          ]),
          text("address_label", "Working address label", "Working address"), text("registered_label", "Registered address label", "Registered address"),
          text("copyright", "Copyright line", "{company}. All rights reserved.", { span: 2, help: "The © and the year are added for you" }),
          items("legal", "Bottom links", [text("label", "Text", ""), link("to", "Link", "")], [
            { label: "Privacy", to: "/privacy" }, { label: "Terms", to: "/terms" }, { label: "Team login", to: "/admin" },
          ]),
        ],
      },
      {
        key: "cta", title: "Bottom banner (shared)", fixed: true,
        fields: [
          text("title", "Title", "Tell us your problem.", { span: 2 }),
          body("We'll tell you honestly whether custom software is the right answer — and if it isn't, who to talk to instead."),
          text("button", "Main button", "Start a project"), link("button_to", "Main button link", "/contact"),
          text("second", "Second button", "About the studio"), link("second_to", "Second button link", "/about"),
          text("alt", "Second button, on the page it links to", "See our work"), link("alt_to", "Its link there", "/our-work"),
          lines("points", "Points under the buttons", ["A person replies within 24 hours", "100% IP ownership on delivery", "Fixed price per phase"]),
        ],
      },
      {
        key: "notfound", title: "Page not found", fixed: true,
        fields: [text("title", "Title", "This page didn't ship."), text("button", "Button", "Back home"), body("The link may be old, or the page has moved.")],
      },
    ],
  },
  {
    key: "home", label: "Home", path: "/",
    sections: [
      {
        key: "hero", title: "Top section", fixed: true,
        fields: [
          text("eyebrow", "Small label above the title", "Product studio & service agency", { span: 2 }),
          text("title", "Title, first line", "We build"), text("last_line", "Title, last line", "for businesses."),
          lines("words", "Rotating words in the title", ["custom software.", "AI systems.", "web & mobile apps.", "cloud platforms."]),
          body("A senior engineering team that designs, builds and ships business systems — in plain English, with weekly working software and a clean handover you can actually take over."),
          text("button", "Main button", "Start a project"), link("button_to", "Main button link", "/contact"),
          text("second", "Second button", "What we do"), link("second_to", "Second button link", "/services"),
          lines("points", "Points under the buttons", ["Experienced engineers", "Transparent delivery", "Clean handover"]),
          bool("show_picture", "Picture beside the text", true),
          image("picture", "Your own image instead of the animated town", ""),
          ...[["hotel", "Hotel", "Hospitality", "Room and venue booking with live availability"], ["bank", "Bank", "FinTech", "Payments, reconciliation flows and ledgers"],
            ["hospital", "Hospital", "Healthcare", "Patient systems with roles and audit trails"], ["warehouse", "Warehouse", "Logistics", "Dispatch and live tracking that stay accurate"],
          ].flatMap(([k, l, n, d]) => [text(`${k}_name`, `Town: ${l.toLowerCase()} name`, n), text(`${k}_line`, `Town: ${l.toLowerCase()} text`, d)]),
        ],
      },
      {
        key: "ribbon", title: "Moving ribbon",
        fields: [lines("tags", "Words", ["AI & Machine Learning", "Cloud Architecture", "Mobile Apps", "Data Analytics", "Cybersecurity", "Digital Transformation", "Enterprise Software", "DevOps & CI/CD"])],
      },
      { key: "stats", title: "Headline numbers", note: "The numbers are in Site settings.", fields: [] },
      {
        key: "services", title: "Services", note: "The services themselves are under Website > Services.",
        fields: [...heading("What we build", "Specialised practices,", "one integrated team."), text("button", "Button", "All services"), link("button_to", "Button link", "/services")],
      },
      {
        key: "industries", title: "Industries", note: "The industries are under Website > Industries. The Services page shows this section too, with the same text.",
        fields: heading("Industries", "Domain knowledge,", "not just delivery.", "Not on the list? The engineering is the same — the domain work is what we learn with you."),
      },
      {
        key: "approach", title: "How we work",
        fields: [
          ...heading("How we work", "Our engineering", "approach."),
          items("pillars", "Tabs", [
            text("title", "Title", ""), select("scene", "Animation", [["scale", "Servers scaling up"], ["connect", "Connected systems"], ["secure", "Shield and lock"]], "scale"),
            lines("points", "Points", []),
          ], [
            { title: "Scalable architecture", scene: "scale", points: ["Optimised database indexing", "High-performance caching", "Edge & CDN optimisation", "Load balancing & clustering", "Resource auto-scaling"] },
            { title: "Seamless connectivity", scene: "connect", points: ["Secure REST & GraphQL APIs", "Real-time webhooks & events", "Payment & billing integrations", "OAuth2 & SSO identity layer", "Detailed API documentation"] },
            { title: "Secure by design", scene: "secure", points: ["End-to-end data encryption", "Role-based access control", "Automated security testing", "Vulnerability assessments", "GDPR & HIPAA support"] },
          ]),
          text("list_title", "Checklist title", "What you get from day one", { span: 2 }),
          lines("list", "Checklist", ["100% IP ownership — code, schema and config", "No vendor lock-in — standard tech, standard hosting", "Weekly working software on a staging URL",
            "Typecheck, lint and tests gate every merge", "0% outsourced", "24/7 uptime monitoring on what we ship"]),
        ],
      },
      { key: "testimonials", title: "Testimonials", note: "Quotes are under Website > Testimonials. The About page shows this section too, with the same heading. Hidden while there are no quotes.", fields: heading("Clients", "In their words.") },
      banner(),
      { ...seo("HaizoTech — Custom software & AI systems, plainly delivered", "HaizoTech is a product studio and software agency in Coimbatore, India. Custom software, web & mobile apps, AI systems and IT infrastructure — with 100% code ownership."), note: "Used for every page that has none of its own." },
    ],
  },
  {
    key: "services", label: "Services & Solutions", path: "/services", canHide: true,
    sections: [
      {
        key: "header", title: "Page header", fixed: true,
        fields: [...heading("Services & solutions", "What we do,", "done properly.", "Four core services, delivered by one senior team — with weekly working software and code you own outright."),
          text("jump", "Link to the solutions section", "Browse by the problem you're solving", { span: 2 })],
      },
      { key: "core", title: "Core services", note: "Managed under Website > Services.", fields: [text("more", "Link text on each service", "Read more")] },
      { key: "more", title: "Other services", note: "Services not marked as core.", fields: heading("Also in the toolkit", "Specialist practices") },
      {
        key: "solutions", title: "Solutions",
        fields: [
          ...heading("Solutions", "Organised by", "the problem you're solving.", "The same services, combined for where your business is right now."),
          items("items", "Solutions", [
            text("name", "Name", ""), text("short", "Short line", ""), icon("icon", "Icon", "rocket"), area("body", "Text", ""),
            lines("combines", "Combines (tags)", []), lines("points", "Points", []),
            text("button", "Button", ""), select("service", "Preselect in the contact form", SERVICE_CHOICES, "not_sure"),
          ], [
            { icon: "rocket", name: "Startup solutions", short: "MVP in weeks", service: "custom_software", button: "Talk about startup solutions",
              body: "Go from idea to a working product your first customers can use — built on a foundation that survives the next funding round.",
              combines: ["Custom software", "Web & mobile apps"], points: ["Discovery sprint to cut scope to what matters", "Weekly demos on a staging URL", "Analytics from day one", "Clean handover to your first hires"] },
            { icon: "building", name: "Enterprise solutions", short: "Modernise safely", service: "custom_software", button: "Talk about enterprise solutions",
              body: "Replace brittle spreadsheets and legacy tools with systems that integrate with what you already run.",
              combines: ["Custom software", "Network & IT"], points: ["ERP / CRM integrations", "Role-based access and audit trails", "Phased migration, no big-bang cutover", "SLA-backed support"] },
            { icon: "sparkles", name: "AI transformation", short: "Measured AI", service: "ai_systems", button: "Talk about AI transformation",
              body: "RAG, multi-agent orchestration and LLM integrations — with an evaluation harness before anything reaches customers.",
              combines: ["AI systems"], points: ["Use-case audit and ROI estimate", "Private / on-prem deployment options", "Accuracy measured on your data", "Human-in-the-loop by default"] },
            { icon: "cloud", name: "Cloud & digital infrastructure", short: "Always on", service: "network_it", button: "Talk about cloud & digital infrastructure",
              body: "Infrastructure-as-code, zero-trust networking and disaster recovery you have actually tested.",
              combines: ["Network & IT"], points: ["Cloud migration & cost review", "Kubernetes and CI/CD", "Backups verified by restore drills", "24/7 monitoring and alerting"] },
          ]),
        ],
      },
      { key: "industries", title: "Industries", note: "Text is edited on the Home page.", fields: [] },
      banner("Not sure which of these you need?", "Describe the problem. We'll tell you which mix of services solves it — or whether you need us at all."),
      {
        key: "detail", title: "Labels on each service's own page", fixed: true,
        fields: [text("eyebrow", "Small label", "Service"), text("bullets", "Key points title", "What you get"), text("tech", "Technologies title", "Typical stack"),
          text("button", "Button", "Discuss this service"), text("others", "Other services title", "Other services"), text("back", "Back link", "All services")],
      },
      seo(),
    ],
  },
  {
    key: "products", label: "Our work", path: "/our-work", canHide: true,
    sections: [
      {
        key: "header", title: "Page header", fixed: true,
        fields: [...heading("Our work", "Delivered for clients,", "engineered with precision.", "Projects we've built and handed over, followed by the products we build and license ourselves."),
          text("jump", "Link to your products", "Skip to our own products", { span: 2 })],
      },
      {
        key: "work", title: "Client work", note: "Projects are under Website > Client work. Hidden while there are none.",
        fields: [...heading("Client work", "What we've done", "so far.", "Projects we've delivered and handed over, in the words of the people who now own them."),
          bool("show_totals", "Totals next to the title", true), text("badge", "Badge on each project", "Handed over"),
          text("count_label", "Project count label", "projects handed over"), text("rating_label", "Average rating label", "average client rating"),
          text("all", "Button to all projects", "See all projects", { help: "Three projects are shown here. The button appears when there are more." })],
      },
      {
        key: "own", title: "Our products", note: "Products are under Website > Products.",
        fields: [...heading("Our products", "Scalable products,", "built in-house.", "The same engineering standards, pointed at problems we care about."),
          text("button", "Main button", "Learn more"), text("second", "Second button", "Request a demo")],
      },
      banner("Need something bespoke?", "Our products show how we build. Our services put the same team on your problem."),
      {
        key: "all_work", title: "Page with all client projects", fixed: true, note: "Opens from the button under the first three projects.",
        fields: [...heading("Client work", "Every project", "we've handed over.", "All the work we've delivered for clients, in the words of the people who now own it."), text("back", "Back link", "Our work")],
      },
      {
        key: "detail", title: "Labels on each product's own page", fixed: true,
        fields: [text("button", "Main button", "Request a demo"), text("visit", "Website button", "Visit"), text("bullets", "Features title", "Features"),
          text("tech", "Technologies title", "Built with"), text("back", "Back link", "All products")],
      },
      seo(),
    ],
  },
  {
    key: "about", label: "About", path: "/about", canHide: true,
    sections: [
      {
        key: "header", title: "Page header", fixed: true,
        fields: heading("About HaizoTech", "Turning bold ideas into", "scalable digital products.", "A software product and engineering studio in Coimbatore, India — building our own products and custom systems for clients."),
      },
      {
        key: "story", title: "Your story",
        fields: [
          text("title", "Title", "Where this started", { span: 2 }),
          area("body", "Text", "We founded HaizoTech in Coimbatore because the clients we met were stuck between two bad options: rigid off-the-shelf SaaS that bent their business around someone else's workflow, or fragile custom code that nobody could maintain once the original developer left.\n\nWe built a studio around a third option — and around two things we refuse to do.", { rows: 8, help: "Leave an empty line between paragraphs" }),
          items("refusals", "Things you refuse to do (struck out)", [
            text("title", "Title", ""), select("scene", "Animation", [["fit", "Shape that doesn't fit"], ["stack", "Stack that stands firm"]], "fit"), area("body", "Text", "", { rows: 2 }),
          ], [
            { title: "Rigid off-the-shelf software", body: "We build around how you actually work.", scene: "fit" },
            { title: "Temporary or fragile fixes", body: "Clean code, robust architecture, full ownership of the system.", scene: "stack" },
          ]),
        ],
      },
      {
        key: "purpose", title: "Mission & vision",
        fields: [items("items", "Cards", [
          text("title", "Title", ""), select("scene", "Animation", [["target", "Target"], ["vision", "Telescope and stars"]], "target"), area("body", "Text", "", { rows: 2 }),
        ], [
          { title: "Mission", body: "Build robust products and custom solutions that remove operational bottlenecks.", scene: "target" },
          { title: "Vision", body: "Be the trusted technology partner for modern enterprises.", scene: "vision" },
        ])],
      },
      {
        key: "team", title: "Leadership & location",
        fields: [
          ...heading("Leadership", "Founders who still write code.", "", "Both co-founders are hands-on in engineering, so the people you talk to are the people building your system."),
          items("people", "People", [text("name", "Name", ""), text("role", "Role", ""), color("color", "Colour", "#1E82E8"), image("photo", "Photo (initials are shown without one)", "")], [
            { name: "Gokul S", role: "Co-founder", color: "#1E82E8", photo: "" }, { name: "Khaleefulla Z", role: "Co-founder", color: "#6366F1", photo: "" },
          ]),
          bool("show_location", "Location card", true), text("location", "Location title", "Coimbatore, Tamil Nadu"),
        ],
      },
      { key: "stats", title: "Headline numbers", note: "The numbers are in Site settings.", fields: [] },
      {
        key: "values", title: "Core values",
        fields: [...heading("Core values", "What we hold ourselves to."), items("items", "Values", [text("title", "Title", ""), icon("icon", "Icon", "gem"), area("body", "Text", "", { rows: 2 })], [
          { icon: "gem", title: "Engineering excellence", body: "Clean code, real tests, and architecture that holds up when the business grows." },
          { icon: "database", title: "Data integrity first", body: "Your data is the business. We design schemas, backups and access with that in mind." },
          { icon: "key-round", title: "Absolute ownership", body: "Code, schema, infrastructure and credentials belong to you — no hostages." },
          { icon: "handshake", title: "Transparent partnership", body: "Plain-English updates, working software every week, honest estimates." },
        ])],
      },
      { key: "testimonials", title: "Testimonials", note: "Quotes are under Website > Testimonials, and the heading is edited on the Home page. Hidden while there are no quotes.", fields: [] },
      banner(),
      seo(),
    ],
  },
  {
    key: "careers", label: "Careers", path: "/careers", canHide: true,
    sections: [
      {
        key: "header", title: "Page header", fixed: true,
        fields: heading("Careers & hiring", "Build things that", "have to work.", "A small senior team — engineering, product and design — that hires when there's a real need, not to fill seats."),
      },
      {
        key: "jobs", title: "Open roles", note: "Roles are under Website > Careers.",
        fields: [
          lines("tags", "Tags above the list", ["Engineering", "Product", "Design", "Remote friendly"]),
          text("apply", "Apply button", "Apply for this role"), text("general_text", "Below the list", "Don't see your role?"), text("general_link", "Below the list, link", "Send a general application."),
          text("empty_title", "When nothing is open: title", "Nothing open right now."), text("empty_button", "When nothing is open: button", "Send us your profile"),
          area("empty_body", "When nothing is open: text", "We still want to hear from good people. Send us your profile and we'll reach out when something fits.", { rows: 2 }),
          text("question", "Last question in the form", "Why {company}?"), text("submit", "Form button", "Submit application"),
          text("sent_title", "After sending: title", "Application received."), text("sent_body", "After sending: text", "A person reads every one. We'll be in touch."),
        ],
      },
      {
        key: "life", title: "What it's like here",
        fields: [
          ...heading("How we work", "What it's like here.", "", "Senior people, small teams, real ownership. Every engineer talks to clients, ships weekly and owns what they build — and nothing at {company} is outsourced."),
          items("items", "Cards", [text("title", "Title", ""), select("scene", "Animation", [["talk", "Conversation"], ["ship", "Week that ships"], ["own", "Planted flag"], ["team", "Team circle"]], "talk")], [
            { title: "Talk to clients", scene: "talk" }, { title: "Ship weekly", scene: "ship" }, { title: "Own what you build", scene: "own" }, { title: "Nothing outsourced", scene: "team" },
          ]),
        ],
      },
      { ...banner(), hidden: true },
      seo(),
    ],
  },
  {
    key: "blog", label: "Blog", path: "/blog", canHide: true,
    sections: [
      { key: "header", title: "Page header", fixed: true, fields: heading("Blog", "Notes from the", "engineering room.", "How we build, what we've learned, and the occasional strong opinion about databases.") },
      {
        key: "posts", title: "Posts", fixed: true, note: "Posts are under Website > Blog.",
        fields: [
          text("empty_title", "With no posts: title", "First posts are being written."), text("empty_button", "With no posts: button", "Notify me"),
          area("empty_body", "With no posts: text", "Leave your email and we'll tell you when they're up. No spam, ever.", { rows: 2 }), text("done", "After signing up", "You're on the list."),
          text("draft", "With no posts: label on the draft cards", "Draft in progress", { help: "Empty hides the label" }),
          text("more", "Title above other posts, on each post", "Keep reading"),
        ],
      },
      seo(),
    ],
  },
  {
    key: "contact", label: "Contact", path: "/contact",
    sections: [
      { key: "header", title: "Page header", fixed: true, fields: heading("Contact", "Let's talk about the problem,", "not the pitch.", "A person on the engineering team reads every enquiry and replies {response_time}.") },
      {
        key: "details", title: "Contact details", fixed: true, note: "The email, phone, WhatsApp number and address are in Site settings. Empty ones are hidden.",
        fields: [
          text("email", "Email label", "Email"), text("email_note", "Email note", "Goes to the team, not a shared inbox"),
          text("phone", "Phone label", "Phone"), text("phone_note", "Phone note", "Mon–Sat, IST working hours"),
          text("whatsapp", "WhatsApp label", "WhatsApp"), text("whatsapp_text", "WhatsApp text", "Message us"),
          text("address", "Address label", "Office"), text("response", "Response time label", "Response time"),
          bool("show_map", "Google map", true),
        ],
      },
      {
        key: "form", title: "Enquiry form", fixed: true,
        fields: [
          text("service_question", "First question", "What do you need?"), text("budget_question", "Second question", "Budget range"),
          ...SERVICE_CHOICES.map(([v, l]) => text(`service_${v}`, `Need: ${l}`, l, { help: "Empty hides this choice" })),
          ...[["lt_2l", "Under ₹2L"], ["2_5l", "₹2–5L"], ["5_15l", "₹5–15L"], ["gt_15l", "₹15L+"], ["not_sure", "Not sure"]].map(([v, l]) => text(`budget_${v}`, `Budget: ${l}`, l, { help: "Keep the same amounts: the CRM stores this range" })),
          text("message", "Message question", "Tell us about your project"), text("placeholder", "Message hint", "What's the problem, who has it, and what happens if it isn't solved?"),
          text("button", "Button", "Send enquiry"), text("note", "Small print", "We use your details only to reply to this enquiry."),
          text("sent_title", "After sending: title", "Thanks, {name}."), text("sent_body", "After sending: text", "Your enquiry is with the team. Expect a reply from a real person {response_time}."),
        ],
      },
      seo(),
    ],
  },
  {
    key: "legal", label: "Privacy & terms", path: "/privacy",
    sections: [
      ...[
        ["privacy", "Privacy policy", `This is a starter text. Have it reviewed before relying on it.

## What we collect

When you use the contact or careers forms we collect what you type in: your name, email, phone, company, message and, for applications, your résumé. We also record the IP address of form submissions to prevent abuse.

## How we use it

Only to reply to your enquiry or assess your application. We do not sell or share your details with third parties for marketing.

## Google Maps

The contact page shows a map from Google. When it loads, Google receives your IP address and may set cookies under its own privacy policy.

## How long we keep it

Enquiries and applications are kept for as long as needed to handle them, and deleted on request.

## Your rights

Email [{email}](mailto:{email}) to see, correct or delete the data we hold about you.`],
        ["terms", "Terms of service", `This is a starter text. Have it reviewed before relying on it.

## Use of this website

The content on this site is provided by {company} for general information. It does not form an offer or contract.

## Engagements

Client work is governed by a separate written agreement and scope document for each engagement.

## Intellectual property

The {company} name, logo and product names are ours. Content may not be reproduced without permission.

## Contact

Questions? Email [{email}](mailto:{email}).`],
      ].map(([key, t, md]) => ({
        key, title: t, fixed: true,
        fields: [text("eyebrow", "Small label", "Legal"), text("title", "Title", t), { name: "body", label: "Text (Markdown)", type: "markdown", span: 2, rows: 18, def: md }],
      })),
    ],
  },
];

export const PAGE = Object.fromEntries(PAGES.map((p) => [p.key, p]));

const clone = (v) => (v && typeof v === "object" ? structuredClone(v) : v);

/** A new blank row for an `items` field. */
export const blankRow = (fields) => Object.fromEntries(fields.map((f) => [f.name, clone(f.def)]));

/** The original content of a section. */
export const sectionDefaults = (section) => ({ visible: !section.hidden, ...blankRow(section.fields) });

/**
 * Saved content laid over the defaults: { hidden, order: [section keys], [section key]: values }.
 * Tolerates anything missing or of the wrong kind, so old or odd data can't break a page.
 */
export function resolvePage(page, saved) {
  const data = saved && typeof saved === "object" ? saved : {};
  const sections = {};
  for (const s of page.sections) {
    const values = sectionDefaults(s);
    const own = data[s.key] && typeof data[s.key] === "object" ? data[s.key] : {};
    for (const k of Object.keys(values)) {
      if (own[k] !== undefined && own[k] !== null && typeof own[k] === typeof values[k] && Array.isArray(own[k]) === Array.isArray(values[k])) values[k] = own[k];
    }
    if (s.fixed) values.visible = true;
    sections[s.key] = values;
  }
  const movable = page.sections.filter((s) => !s.fixed).map((s) => s.key);
  const order = (Array.isArray(data.order) ? data.order : []).filter((k, i, a) => movable.includes(k) && a.indexOf(k) === i);
  // sections added to the site later take their usual place
  movable.forEach((k, i) => { if (!order.includes(k)) order.splice(i, 0, k); });
  return { hidden: !!(page.canHide && data.hidden), order, sections };
}
