// Bank aliases and NAPAS BINs from https://www.vietqr.io/api-bank
const banks = [
  ["971025", "MoMo", "Ví MoMo", "CTCP Dịch Vụ Di Động Trực Tuyến"],
  ["970415", "VietinBank", "ICB", "Ngân hàng TMCP Công thương Việt Nam"],
  ["970436", "Vietcombank", "VCB", "Ngân hàng TMCP Ngoại Thương Việt Nam"],
  ["970418", "BIDV", "BIDV", "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam"],
  ["970405", "Agribank", "VBA", "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam"],
  ["970448", "OCB", "OCB", "Ngân hàng TMCP Phương Đông"],
  ["970422", "MBBank", "MB", "Ngân hàng TMCP Quân đội"],
  ["970407", "Techcombank", "TCB", "Ngân hàng TMCP Kỹ thương Việt Nam"],
  ["970416", "ACB", "ACB", "Ngân hàng TMCP Á Châu"],
  ["970432", "VPBank", "VPB", "Ngân hàng TMCP Việt Nam Thịnh Vượng"],
  ["970423", "TPBank", "TPB", "Ngân hàng TMCP Tiên Phong"],
  ["970403", "Sacombank", "STB", "Ngân hàng TMCP Sài Gòn Tài Lộc"],
  ["970437", "HDBank", "HDB", "Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh"],
  ["970454", "VietCapitalBank", "VCCB", "Ngân hàng TMCP Bản Việt"],
  ["970429", "SCB", "SCB", "Ngân hàng TMCP Sài Gòn"],
  ["970441", "VIB", "VIB", "Ngân hàng TMCP Quốc tế Việt Nam"],
  ["970443", "SHB", "SHB", "Ngân hàng TMCP Sài Gòn - Hà Nội"],
  ["970431", "Eximbank", "EIB", "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam"],
  ["970426", "MSB", "MSB", "Ngân hàng TMCP Hàng Hải"],
  ["546034", "CAKE", "CAKE", "TMCP Việt Nam Thịnh Vượng - Ngân hàng số CAKE by VPBank"],
  ["546035", "Ubank", "Ubank", "TMCP Việt Nam Thịnh Vượng - Ngân hàng số Ubank by VPBank"],
  ["963388", "Timo", "TIMO", "Ngân hàng số Timo by Ban Viet Bank (Timo by Ban Viet Bank)"],
  ["970400", "SaigonBank", "SGICB", "Ngân hàng TMCP Sài Gòn Công Thương"],
  ["970409", "BacABank", "BAB", "Ngân hàng TMCP Bắc Á"],
  ["971133", "PVcomBank Pay", "PVDB", "Ngân hàng số PVcomBank"],
  ["970412", "PVcomBank", "PVCB", "Ngân hàng TMCP Đại Chúng Việt Nam"],
  ["970414", "MBV", "MBV", "Ngân hàng TNHH MTV Việt Nam Hiện Đại"],
  ["970419", "NCB", "NCB", "Ngân hàng TMCP Quốc Dân"],
  ["970424", "ShinhanBank", "SHBVN", "Ngân hàng TNHH MTV Shinhan Việt Nam"],
  ["970425", "ABBANK", "ABB", "Ngân hàng TMCP An Bình"],
  ["970427", "VietABank", "VAB", "Ngân hàng TMCP Việt Á"],
  ["970428", "NamABank", "NAB", "Ngân hàng TMCP Nam Á"],
  ["970430", "PGBank", "PGB", "Ngân hàng TMCP Thịnh vượng và Phát triển"],
  ["970433", "VietBank", "VIETBANK", "Ngân hàng TMCP Việt Nam Thương Tín"],
  ["970438", "BaoVietBank", "BVB", "Ngân hàng TMCP Bảo Việt"],
  ["970440", "SeABank", "SEAB", "Ngân hàng TMCP Đông Nam Á"],
  ["970446", "COOPBANK", "COOPBANK", "Ngân hàng Hợp tác xã Việt Nam"],
  ["970449", "LPBank", "LPB", "Ngân hàng TMCP Lộc Phát Việt Nam"],
  ["970452", "KienLongBank", "KLB", "Ngân hàng TMCP Kiên Long"],
  ["668888", "KBank", "KBank", "Ngân hàng Đại chúng TNHH Kasikornbank"],
  ["970434", "IndovinaBank", "IVB", "Ngân hàng TNHH Indovina"],
  ["422589", "CIMB", "CIMB", "Ngân hàng TNHH MTV CIMB Việt Nam"],
  ["970444", "CBBank", "CBB", "Ngân hàng Thương mại trách nhiệm hữu hạn một thành viên Ngoại thương Công nghệ số (Vietcombank Neo Limited)"],
  ["970457", "Woori", "WVN", "Ngân hàng TNHH MTV Woori Việt Nam"],
  ["970462", "KookminHN", "KBHN", "Ngân hàng Kookmin - Chi nhánh Hà Nội"],
  ["970463", "KookminHCM", "KBHCM", "Ngân hàng Kookmin - Chi nhánh Thành phố Hồ Chí Minh"],
] as const

type BankBin = (typeof banks)[number][0]

export const bankNamesByBin = Object.fromEntries(
  banks.map(([bin, shortName, code, fullName]) => [bin, { shortName, code, fullName: fullName.normalize('NFC') }]),
) as Record<BankBin, { shortName: string; code: string; fullName: string }>

export type Recipient = { bin: string; bank: string; account: string }
export type ReceivingAccount = { bank: string; account: string; recipient: Recipient | null }

export const normalizeBankName = (name: string) => name.toLowerCase().normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '')

export function readReceivingAccount(bankName: string, accountNumber: string): ReceivingAccount {
  const name = bankName.trim()
  const account = accountNumber.trim()
  const key = normalizeBankName(name)
  const bank = banks.find((aliases) => aliases.some((alias) => normalizeBankName(alias) === key))
  const compactAccount = account.replace(/\s/g, '')
  const recipient = bank && /^[a-z0-9]{4,19}$/i.test(compactAccount)
    ? { bin: bank[0], bank: bank[1], account: compactAccount }
    : null
  return { bank: bank?.[1] ?? name, account: recipient?.account ?? account, recipient }
}
