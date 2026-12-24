/* All default inputs, their ranges and their evidence.
   basis: "source"     = the number is stated in the cited document
          "derived"    = simple arithmetic on cited numbers, shown in the note
          "assumption" = my judgement, reason given in the note
   Prices are in local currency (US$ for the US, C$ for Canada). */
(function (root) {
  var sources = {
    wfh2024: { title: "Report on the Annual Global Survey 2024", publisher: "World Federation of Hemophilia", year: 2025, url: "https://www1.wfh.org/publications/files/pdf-2588.pdf" },
    cdcHemo: { title: "A New Study of Hemophilia Occurrence Finds Many More Cases in the United States", publisher: "US Centers for Disease Control and Prevention (archive)", year: "2012 to 2018 data", url: "https://archive.cdc.gov/www_cdc_gov/ncbddd/hemophilia/features/keyfinding-hemophilia-occurrence-US.html" },
    cffHighlights: { title: "2024 Patient Registry Highlights", publisher: "Cystic Fibrosis Foundation", year: 2025, url: "https://www.cff.org/medical-professionals/2024-patient-registry-highlights" },
    cffPdf: { title: "2024 Patient Registry Highlights (PDF)", publisher: "Cystic Fibrosis Foundation", year: 2025, url: "https://www.cff.org/media/37456/download" },
    cfCanada: { title: "Canadian Cystic Fibrosis Registry 2024 Annual Data Report (release)", publisher: "Cystic Fibrosis Canada", year: 2026, url: "https://cysticfibrosis.ca/news/canadian-cystic-fibrosis-registry2024annual-data-report" },
    cihi: { title: "Impact of Trikafta on individuals living with cystic fibrosis", publisher: "Canadian Institute for Health Information", year: 2024, url: "https://www.cihi.ca/en/impact-of-trikafta-on-individuals-living-with-cystic-fibrosis" },
    vertex10k: { title: "Form 10-K for fiscal 2024", publisher: "Vertex Pharmaceuticals (copy hosted by Fortune)", year: 2025, url: "https://fortune.com/company-assets/949/quartr/annual-report-10-k-df057-2025-02-13-09-12-04.pdf" },
    fierce: { title: "Vertex snags FDA nod for once-daily cystic fibrosis triplet Alyftrek", publisher: "Fierce Pharma", year: 2024, url: "https://www.fiercepharma.com/pharma/vertex-snags-fda-nod-once-daily-cystic-fibrosis-triplet-alyftrek-switch-trikafta-kicks" },
    cureSma: { title: "2025 State of SMA Report", publisher: "Cure SMA", year: 2026, url: "https://www.curesma.org/wp-content/uploads/2026/05/2025_State-of_SMA_Report_vWeb.pdf" },
    cadthNus: { title: "Nusinersen (Spinraza) Reimbursement Review", publisher: "CADTH (now Canada's Drug Agency)", year: 2022, url: "https://canjhealthtechnol.ca/index.php/cjht/article/download/SR0713r/1024?inline=1" },
    cadthTri: { title: "Trikafta Reimbursement Recommendation, ages 6 to 11", publisher: "CADTH (now Canada's Drug Agency)", year: 2022, url: "https://canjhealthtechnol.ca/index.php/cjht/article/download/SR0710/784?inline=1" },
    cadthHem: { title: "Pharmacoeconomic Report: Emicizumab (Hemlibra)", publisher: "CADTH, on NCBI Bookshelf", year: 2021, url: "https://www.ncbi.nlm.nih.gov/books/NBK570443/" },
    bioworld: { title: "News report on the FDA approval and price of Hemlibra", publisher: "BioWorld", year: 2017, url: "https://www.bioworld.com/articles/437065" },
    xconomy: { title: "Gene Therapy Advances, But Hemophilia Is No Easy Target", publisher: "Xconomy", year: 2017, url: "https://legacy.xconomy.com/2017/12/13/gene-therapy-advances-but-hemophilia-is-no-easy-target/2" },
    biopharmadive: { title: "News brief on the FDA approval and price of Evrysdi (risdiplam)", publisher: "BioPharma Dive", year: 2020, url: "https://www.biopharmadive.com/news/roche-ptc-risdiplam-approval-spinal-muscular-atrophy/583167/" },
    cadthRis: { title: "Risdiplam (Evrysdi) Reimbursement Recommendation", publisher: "CADTH (now Canada's Drug Agency)", year: 2021, url: "https://www.canjhealthtechnol.ca/index.php/cjht/article/download/sr0661/269?inline=1" }
  };

  function a(base, low, high, basis, note, src) {
    return { base: base, low: low, high: high, basis: basis, note: note, sources: src || [] };
  }
  var US_DISC = "Rebates are confidential. I use the same placeholder for every US drug, with a wide 10 to 35% range.";
  var CA_DISC = "Public plans negotiate confidential prices. I assume a deeper cut than in the US, with a wide 15 to 50% range.";
  var SHARE = "Placeholder for a new product entering a market that already has strong options. Replace it with a view on a specific product.";
  function disc(us) { return us ? a(20, 35, 10, "assumption", US_DISC) : a(30, 50, 15, "assumption", CA_DISC); }
  function share() { return a(15, 5, 30, "assumption", SHARE); }
  function pop(us) {
    return us
      ? a(340110988, 340110988, 340110988, "source", "US population used in the WFH survey, Table 3.", ["wfh2024"])
      : a(41288599, 41288599, 41288599, "source", "Canadian population used in the WFH survey, Table 3.", ["wfh2024"]);
  }

  var data = {
    sources: sources,
    fx: a(0.72, 0.68, 0.76, "assumption", "Rounded exchange rate, US$ per C$1. Check the current rate before quoting a combined total."),
    params: [
      { key: "population", label: "Population", unit: "people", min: 1000000, max: 400000000, step: 1 },
      { key: "prevalence", label: "Prevalence per 100,000 people", unit: "per 100k", min: 0, max: 20, step: 0.01 },
      { key: "diagnosed", label: "Diagnosed", hint: "share of people with the disease", unit: "%", min: 0, max: 100, step: 0.1 },
      { key: "eligible", label: "Eligible", hint: "share of diagnosed", unit: "%", min: 0, max: 100, step: 0.1 },
      { key: "treated", label: "Treated", hint: "share of eligible", unit: "%", min: 0, max: 100, step: 0.1 },
      { key: "listPrice", label: "Annual list price", unit: "money", min: 0, max: 1000000, step: 1 },
      { key: "discount", label: "Discount from list to net", unit: "%", min: 0, max: 90, step: 0.5 },
      { key: "share", label: "Share a new entrant could win", hint: "share of treated", unit: "%", min: 0, max: 100, step: 0.5 }
    ],
    diseases: {
      cf: {
        name: "Cystic fibrosis", short: "CF",
        about: "An inherited disease that mainly affects the lungs and digestion. This model prices CFTR modulators, daily pills that treat the underlying protein defect.",
        regions: {
          us: {
            population: pop(true),
            prevalence: a(9.99, 9.99, 11.8, "derived", "33,989 people in the 2024 US registry, divided by population. The registry covers accredited centres and people who consented, so this is a floor. The high case assumes about 40,000 people.", ["cffPdf", "wfh2024"]),
            diagnosed: a(100, 97, 100, "assumption", "The prevalence figure already counts diagnosed people, so there is no further loss at this step."),
            eligible: a(92.7, 90, 95, "derived", "The registry reports that 7.3% of people were not eligible for any modulator in 2024 because of age or genotype. 100 minus 7.3. The range is mine.", ["cffHighlights"]),
            treated: a(80, 70, 90, "derived", "Vertex says nearly three quarters of about 94,000 people in the US, Europe, Australia and Canada take its CF medicines. 75 / 92.7 is about 81, rounded down to 80. It is a multi-region average used for the US.", ["vertex10k", "cffHighlights"]),
            listPrice: a(346048, 346048, 370269, "source", "Reported annual US list price of Trikafta. The high case is the reported Alyftrek list price.", ["fierce"]),
            discount: disc(true), share: share()
          },
          ca: {
            population: pop(false),
            prevalence: a(11.07, 10.77, 11.6, "derived", "4,571 people in the 2024 Canadian registry, divided by population. The low case uses the 4,445 people CIHI reports for 2022. The high case is mine.", ["cfCanada", "cihi", "wfh2024"]),
            diagnosed: a(100, 97, 100, "assumption", "The prevalence figure already counts diagnosed people, so there is no further loss at this step."),
            eligible: a(92.7, 88, 95, "assumption", "I did not find a Canadian share I could open, so I reuse the US figure. Genotype mix and label ages can differ."),
            treated: a(60, 55, 80, "derived", "CIHI reports 56% of Canadians with CF used a modulator in 2022. 56 / 92.7 is about 60. Uptake has probably risen since, so the high case matches the US.", ["cihi"]),
            listPrice: a(306810, 306810, 306810, "source", "CADTH's expected cost of Trikafta per patient per year at the submitted list price. CIHI spending and user counts for 2022 imply far less per user, but that was a partial year.", ["cadthTri"]),
            discount: disc(false), share: share()
          }
        }
      },
      hema: {
        name: "Hemophilia A", short: "Hemophilia A",
        about: "A bleeding disorder caused by low clotting factor VIII, seen mostly in males. This model prices preventive treatment (prophylaxis) for severe disease.",
        regions: {
          us: {
            population: pop(true),
            prevalence: a(6, 5.5, 8.55, "derived", "CDC reports 12 cases per 100,000 males. I halve it for the whole population. The low case is mine. The high case halves WFH's global estimate of 17.1 per 100,000 males.", ["cdcHemo", "wfh2024"]),
            diagnosed: a(81.5, 81.5, 95, "derived", "16,629 people identified in the WFH survey, divided by the 20,407 implied by the CDC rate. This measures who shows up in care data and may understate diagnosis, so I also use it as the low case. The high case is mine.", ["wfh2024", "cdcHemo"]),
            eligible: a(41, 35, 60, "derived", "CDC says just over 4 in 10 males with hemophilia have the severe form. I read that as 41%. It covers types A and B together. The high case adds some moderate patients.", ["cdcHemo"]),
            treated: a(82, 80, 89, "derived", "WFH lists estimated prophylaxis use in severe US patients of 89% up to age 18 and 80% from age 19. I weight toward adults.", ["wfh2024"]),
            listPrice: a(448000, 250000, 482000, "source", "Launch list price of Hemlibra after the first year, for a 58 kg patient, reported in 2017. Today's price may differ. The high case is the reported first-year price. The low case is the bottom of a range a patient group gave for factor treatment in an adult with severe disease.", ["bioworld", "xconomy"]),
            discount: disc(true), share: share()
          },
          ca: {
            population: pop(false),
            prevalence: a(8.88, 8, 9.5, "derived", "3,667 Canadians with hemophilia A in the WFH survey, divided by population. The range is mine.", ["wfh2024"]),
            diagnosed: a(100, 95, 100, "assumption", "The prevalence figure already counts identified people, so there is no further loss at this step."),
            eligible: a(35, 25, 45, "derived", "WFH estimates 6.0 severe cases out of 17.1 total per 100,000 males, which is 35%. This is a global ratio. I found no Canadian severity split.", ["wfh2024"]),
            treated: a(82, 70, 89, "assumption", "WFH has no Canadian prophylaxis figure, so I reuse the US estimate."),
            listPrice: a(472731, 344232, 668685, "source", "Yearly factor VIII prophylaxis for a 70 kg adult, weighted by market share, from the CADTH review of Hemlibra. The low case is Adynovate at 40 kg. The high case is Hemlibra after the first year. The review says real factor prices are probably lower.", ["cadthHem"]),
            discount: disc(false), share: share()
          }
        }
      },
      sma: {
        name: "Spinal muscular atrophy", short: "SMA",
        about: "A genetic disease that causes loss of motor neurons and muscle strength. This model prices ongoing yearly drug treatment, using risdiplam as the reference in Canada.",
        regions: {
          us: {
            population: pop(true),
            prevalence: a(2.72, 2.65, 2.79, "derived", "Cure SMA estimates 9,000 to 9,500 people living with SMA in the US. I use the midpoint, 9,250, divided by population.", ["cureSma", "wfh2024"]),
            diagnosed: a(95, 90, 100, "assumption", "Newborn screening now covers every state, but some adults with milder disease may lack a genetic diagnosis."),
            eligible: a(95, 85, 100, "assumption", "Approved options cover most ages. I leave a small allowance for people who are not clinical candidates."),
            treated: a(85.3, 75, 95, "derived", "Cure SMA estimates about 77% of people with SMA were using an approved treatment in late 2025. 77 / (95% × 95%) is 85.3% of eligible people. The range is mine.", ["cureSma"]),
            listPrice: a(340000, 270000, 375000, "source", "Launch list price of Evrysdi, which is capped at this level from 44 pounds. Smaller children cost less. The high case is the reported yearly price of Spinraza after year one. The low case is mine.", ["biopharmadive"]),
            discount: disc(true), share: share()
          },
          ca: {
            population: pop(false),
            prevalence: a(2.72, 1.7, 5.18, "derived", "I apply the US rate, which gives about 1,120 people. CADTH cites a wide range of 700 to 2,140 active Canadian cases, which sets the low and high.", ["cureSma", "cadthNus"]),
            diagnosed: a(95, 90, 100, "assumption", "Set equal to the US. I found no Canadian figure."),
            eligible: a(80, 60, 95, "assumption", "Set below the US because public funding criteria can limit access by age and disease type."),
            treated: a(75, 60, 90, "assumption", "Set below the US estimate. I found no national treated count."),
            listPrice: a(354000, 335415, 354000, "source", "CADTH's annual cost of risdiplam at the submitted price, for patients aged 2 and over weighing at least 20 kg. Younger children cost less.", ["cadthRis"]),
            discount: disc(false), share: share()
          }
        }
      }
    }
  };
  root.ASSUMPTIONS = data;
  if (typeof module !== "undefined" && module.exports) module.exports = data;
})(typeof window !== "undefined" ? window : globalThis);
