export const reportOverview = {
  revenue: 8450000,
  orders: 684,
  grossProfit: 2140000,
  grossMargin: 25.3,
  averageOrderValue: 12354,
  retailRevenue: 4860000,
  wholesaleRevenue: 3590000,
  inventoryValue: 12700000,
};
export const salesTrend = [42, 58, 51, 69, 64, 78, 73, 88, 81, 94, 90, 100];
export const salesByProduct = [
  {
    name: "Bosch GSB 18V Impact Drill",
    sku: "BOS-GSB18V",
    units: 126,
    revenue: 2331000,
    cogs: 1663200,
    grossProfit: 667800,
    margin: 28.6,
  },
  {
    name: "Makita GA9020 Angle Grinder",
    sku: "MAK-GA9020",
    units: 98,
    revenue: 1450400,
    cogs: 989800,
    grossProfit: 460600,
    margin: 31.8,
  },
  {
    name: "TOTAL 3.5kVA Generator",
    sku: "TOT-TP135",
    units: 22,
    revenue: 1419000,
    cogs: 1045000,
    grossProfit: 374000,
    margin: 26.4,
  },
  {
    name: "INGCO 200A Inverter Welder",
    sku: "ING-MMA200",
    units: 54,
    revenue: 1047600,
    cogs: 750600,
    grossProfit: 297000,
    margin: 28.4,
  },
];
export const salesByCategory = [
  { name: "Drills & Drivers", value: 2840000 },
  { name: "Grinders", value: 1450400 },
  { name: "Generators", value: 1419000 },
  { name: "Welding", value: 1047600 },
  { name: "Saws", value: 960000 },
];
export const salesByBrand = [
  { name: "Bosch", value: 3120000 },
  { name: "Makita", value: 1880000 },
  { name: "TOTAL", value: 1540000 },
  { name: "INGCO", value: 1090000 },
  { name: "DeWalt", value: 820000 },
];
export const orderReport = {
  received: 684,
  pending: 21,
  processing: 18,
  packed: 12,
  shipped: 31,
  delivered: 569,
  cancelled: 19,
  returned: 14,
  averageProcessing: "4.2 hours",
  averageFulfilment: "1.8 days",
};
export const inventoryReport = {
  inventoryValue: 12700000,
  totalSkus: 1284,
  availableUnits: 8942,
  reservedUnits: 286,
  damagedUnits: 41,
  lowStock: 7,
  outOfStock: 3,
  fastMoving: 28,
  slowMoving: 46,
  stockReceived: 1420,
  adjustments: 34,
  transfers: 18,
};
export const customerReport = {
  newCustomers: 84,
  returningCustomers: 312,
  retailCustomers: 1082,
  wholesaleCustomers: 74,
  averageOrders: 2.8,
  repeatRate: 41.6,
  topCustomers: [
    "ABC Hardware Ltd",
    "BuildPro Contractors",
    "Coast Tool Centre",
  ],
};
export const wholesaleReport = {
  activeAccounts: 68,
  pendingApplications: 4,
  orders: 129,
  revenue: 3590000,
  averageOrder: 27829,
  quotationConversion: 38.4,
  topBuyers: ["ABC Hardware Ltd", "BuildPro Contractors", "Coast Tool Centre"],
};
export const paymentReport = {
  received: 8240000,
  successful: 661,
  pending: 11,
  failed: 12,
  refunds: 92700,
  mpesaVolume: 7980000,
  reconciliationExceptions: 2,
};
