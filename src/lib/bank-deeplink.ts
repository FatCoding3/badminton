import { bankNamesByBin } from './banks'

type BankApp = {
  bin: keyof typeof bankNamesByBin
  appName: string
  shortName?: string
  issuerBin?: keyof typeof bankNamesByBin
  scheme: string
  androidPackage: string
  path?: string
}

// App identifiers and QR transfer routes cross-referenced with 6pm's device research.
// https://at6pm.app/blog/eng-reading-vietqr-on-device
const appRoutes: readonly BankApp[] = [
  { bin: '970425', appName: 'ABBANK', scheme: 'vn.abbank.retail', androidPackage: 'vn.abbank.retail' },
  { bin: '970416', appName: 'ACB ONE', scheme: 'acbone', androidPackage: 'mobile.acb.com.vn' },
  { bin: '970418', appName: 'BIDV SmartBanking', scheme: 'dl.bidvsmartbanking.vn', androidPackage: 'com.vnpay.bidv' },
  { bin: '970454', shortName: 'BVBank', appName: 'BVBank Digimi', scheme: 'bvb.digimi', androidPackage: 'vn.banvietbank.mobilebanking' },
  { bin: '546034', issuerBin: '970432', appName: 'CAKE', scheme: 'cake.vn', androidPackage: 'xyz.be.cake' },
  { bin: '970431', appName: 'Eximbank EDigi', scheme: 'eximbankomnimobile', androidPackage: 'com.vnpay.EximBankOmni' },
  { bin: '970437', appName: 'HDBank', scheme: 'hdbankmobile', androidPackage: 'com.vnpay.hdbank' },
  { bin: '668888', appName: 'K PLUS Vietnam', scheme: 'kbank.kplusvn', androidPackage: 'com.kasikornbank.kplus.vn' },
  { bin: '970449', appName: 'LPBank', scheme: 'lv24h', androidPackage: 'vn.com.lpbank.digibank' },
  { bin: '970422', shortName: 'MB', appName: 'MB Bank', scheme: 'mbbank', androidPackage: 'com.mbmobile' },
  { bin: '970414', appName: 'MBV Bank', scheme: 'mbv', androidPackage: 'com.mbv.mobilebanking' },
  { bin: '970426', appName: 'MSB Digital Bank', scheme: 'msbdigibank', androidPackage: 'vn.com.msb.smartBanking' },
  { bin: '970441', appName: 'MyVIB', scheme: 'myvib2', androidPackage: 'com.vib.myvib2' },
  { bin: '970448', appName: 'OCB OMNI', scheme: 'newomni-app', androidPackage: 'vn.com.ocb.awe' },
  { bin: '970430', appName: 'PGBank', scheme: 'pgbank.partner', androidPackage: 'pgbankApp.pgbank.com.vn' },
  { bin: '970412', appName: 'PVConnect', scheme: 'pvcapp', androidPackage: 'com.pvcombank.retail' },
  { bin: '970403', appName: 'Sacombank Pay', scheme: 'sacombankpay', androidPackage: 'com.sacombank.ewallet' },
  { bin: '970440', appName: 'SeAMobile', scheme: 'seamobile', androidPackage: 'vn.com.seabank.mb1' },
  { bin: '970443', appName: 'SHB SAHA', scheme: 'saha', androidPackage: 'vn.shb.saha.mbanking' },
  { bin: '970407', appName: 'Techcombank Mobile', scheme: 'tcb', androidPackage: 'vn.com.techcombank.bb.app' },
  { bin: '963388', issuerBin: '970454', appName: 'Timo', scheme: 'timo', androidPackage: 'io.lifestyle.plus' },
  { bin: '970423', appName: 'TPBank Mobile', scheme: 'hydro', androidPackage: 'com.tpb.mb.gprsandroid' },
  { bin: '970427', appName: 'VietABank', scheme: 'zalo.vietaomni', androidPackage: 'com.vn.vietaomni' },
  { bin: '970433', appName: 'Vietbank Digital Plus', scheme: 'vietbankzalo', androidPackage: 'com.vn.vietbankomni' },
  { bin: '970415', appName: 'VietinBank iPay', scheme: 'vietinbankipay', androidPackage: 'com.vietinbank.ipay', path: 'host.qrTransfer' },
  { bin: '970432', appName: 'VPBank NEO', scheme: 'vpbankneo', androidPackage: 'com.vnpay.vpbankonline' },
  { bin: '970457', appName: 'Woori WON Vietnam', scheme: 'wvbs', androidPackage: 'vn.com.woori.smart' },
]

export const bankApps = appRoutes.map((app) => {
  const bank = bankNamesByBin[app.bin]
  const issuer = bankNamesByBin[app.issuerBin ?? app.bin]
  return { ...app, shortName: app.shortName ?? bank.shortName, fullName: issuer.fullName, code: bank.code }
})

export function bankTransferLink(app: BankApp, payload: string, android: boolean) {
  const path = app.path ?? 'applink'
  const transfer = `//${path}?targetPage=QRPay&qrContent=${encodeURIComponent(payload)}`
  if (android) return `intent:${transfer}#Intent;scheme=${app.scheme};package=${app.androidPackage};end`
  return `${app.scheme}:${transfer}`
}
