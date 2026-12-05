type BankApp = {
  name: string
  scheme: string
  androidPackage: string
  path?: string
}

// App identifiers and QR transfer routes cross-referenced with 6pm's device research.
// https://at6pm.app/blog/eng-reading-vietqr-on-device
export const bankApps: readonly BankApp[] = [
  { name: 'ABBANK', scheme: 'vn.abbank.retail', androidPackage: 'vn.abbank.retail' },
  { name: 'ACB ONE', scheme: 'acbone', androidPackage: 'mobile.acb.com.vn' },
  { name: 'BIDV SmartBanking', scheme: 'dl.bidvsmartbanking.vn', androidPackage: 'com.vnpay.bidv' },
  { name: 'BVBank Digimi', scheme: 'bvb.digimi', androidPackage: 'vn.banvietbank.mobilebanking' },
  { name: 'CAKE', scheme: 'cake.vn', androidPackage: 'xyz.be.cake' },
  { name: 'Eximbank EDigi', scheme: 'eximbankomnimobile', androidPackage: 'com.vnpay.EximBankOmni' },
  { name: 'HDBank', scheme: 'hdbankmobile', androidPackage: 'com.vnpay.hdbank' },
  { name: 'K PLUS Vietnam', scheme: 'kbank.kplusvn', androidPackage: 'com.kasikornbank.kplus.vn' },
  { name: 'LPBank', scheme: 'lv24h', androidPackage: 'vn.com.lpbank.digibank' },
  { name: 'MB Bank', scheme: 'mbbank', androidPackage: 'com.mbmobile' },
  { name: 'MBV Bank', scheme: 'mbv', androidPackage: 'com.mbv.mobilebanking' },
  { name: 'MSB Digital Bank', scheme: 'msbdigibank', androidPackage: 'vn.com.msb.smartBanking' },
  { name: 'MyVIB', scheme: 'myvib2', androidPackage: 'com.vib.myvib2' },
  { name: 'OCB OMNI', scheme: 'newomni-app', androidPackage: 'vn.com.ocb.awe' },
  { name: 'PVConnect', scheme: 'pvcapp', androidPackage: 'com.pvcombank.retail' },
  { name: 'Sacombank Pay', scheme: 'sacombankpay', androidPackage: 'com.sacombank.ewallet' },
  { name: 'SeAMobile', scheme: 'seamobile', androidPackage: 'vn.com.seabank.mb1' },
  { name: 'SHB SAHA', scheme: 'saha', androidPackage: 'vn.shb.saha.mbanking' },
  { name: 'Techcombank Mobile', scheme: 'tcb', androidPackage: 'vn.com.techcombank.bb.app' },
  { name: 'Timo', scheme: 'timo', androidPackage: 'io.lifestyle.plus' },
  { name: 'TPBank Mobile', scheme: 'hydro', androidPackage: 'com.tpb.mb.gprsandroid' },
  { name: 'VietinBank iPay', scheme: 'vietinbankipay', androidPackage: 'com.vietinbank.ipay', path: 'host.qrTransfer' },
  { name: 'VPBank NEO', scheme: 'vpbankneo', androidPackage: 'com.vnpay.vpbankonline' },
  { name: 'Woori WON Vietnam', scheme: 'wvbs', androidPackage: 'vn.com.woori.smart' },
]

export function bankTransferLink(app: BankApp, payload: string, android: boolean) {
  const path = app.path ?? 'applink'
  const transfer = `//${path}?targetPage=QRPay&qrContent=${encodeURIComponent(payload)}`
  if (android) return `intent:${transfer}#Intent;scheme=${app.scheme};package=${app.androidPackage};end`
  return `${app.scheme}:${transfer}`
}
