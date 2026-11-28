// VarsityPay web config. The web server proxies /api to the Phase 2 API
// (localhost:3100), so the browser stays same-origin and no CORS is needed.
// All values below are Stellar TESTNET. The test USDC is a test asset
// issued by the Phase 1 deployer, NOT Circle USDC.
window.VARSITYPAY_CONFIG = {
  apiBase: "/api",
  network: "testnet",
  escrowContract: "CCAUF75IDUZRKZNJATBL3AYPIT3C5JXXB3NH4NMXAUZYYXFZTXVLQSKK",
  tokenContract: "CC2TKN3UYLICLVYJ7HB5NGT4A6VKXF7DSVYBGSCKH23TWVZWMSUI5YU4",
  assetCode: "USDC",
  assetIssuer: "GBKMYWBULK5WVQ6VUNOYHYRZLHN2AKW7BOZZUZQ6OKSUILLRKJRMKRDM",
  explorerContract: "https://stellar.expert/explorer/testnet/contract/CCAUF75IDUZRKZNJATBL3AYPIT3C5JXXB3NH4NMXAUZYYXFZTXVLQSKK",
  // Testnet demo accounts (public keys only). These are the Phase 1
  // test accounts; the web never holds their secrets.
  buyer: { id: "buyer-1", name: "Test Buyer", stellarAddress: "GDIQGWWUGKFRHU4C7SLONQIE6NDD43CVDR6JLRN4JEZKNR6RX3I2HEEH" },
  vendor: { id: "vendor-1", name: "Mama Ndi Canteen", stellarAddress: "GDXPOU3QWTNIXFL5ICJDPW5PB3WZJSJCUFI4VAJNIBRRHH347WFIJOXT" },
  admin: { id: "admin-1", name: "Test Admin", stellarAddress: "GBKMYWBULK5WVQ6VUNOYHYRZLHN2AKW7BOZZUZQ6OKSUILLRKJRMKRDM" },
  // A real funded testnet account with NO USDC trustline, so the
  // trustline block can be shown for real, not faked.
  noTrustVendor: { id: "vendor-2", name: "Test Vendor (no USDC yet)", stellarAddress: "GAWXSTO7V3QVJF2PYYJI626UBOYKLXYI2BDJUD5J5PRNLZRZZKP7NMPL" },
};
