import type { MessageKey } from './en';

// REVIEW: needs native check. These Vietnamese strings are a draft written for a 10-12 year old.
// 'app.title' is a working title; the product owner chooses the real name later.
export const vi: Record<MessageKey, string> = {
  'app.title': 'Game Gõ Phím Vui',

  'common.back': 'Quay lại',
  'common.cancel': 'Huỷ',
  'common.close': 'Đóng',
  'common.continue': 'Tiếp tục',

  'lang.label': 'Ngôn ngữ',
  'lang.en': 'English',
  'lang.vi': 'Tiếng Việt',

  'profile.fallbackName': 'Người chơi',

  'banner.memory':
    'Tiến độ của bạn chỉ được giữ đến khi đóng thẻ này. Hãy tải file sao lưu về để không bị mất.',
  'banner.memory.action': 'Sao lưu ngay',

  'issue.indexCorrupt':
    'Danh sách người chơi bị hỏng. Game đã dựng lại danh sách. Bản sao của dữ liệu hỏng vẫn được giữ an toàn.',
  'issue.profileCorrupt':
    'Có một người chơi không đọc được nên đã được cất riêng an toàn. Những người chơi khác vẫn bình thường.',
  'issue.profileRecovered': 'Đã tìm lại được một người chơi bị lạc: {name}.',
  'issue.profileNewer':
    'Có một người chơi được lưu bởi phiên bản game mới hơn. Hãy cập nhật game để mở người chơi đó.',

  'save.failed.quota': 'Trình duyệt hết chỗ để lưu rồi. Hãy tải file sao lưu về ngay nhé.',
  'save.failed.blocked': 'Trình duyệt không cho game lưu dữ liệu. Hãy tải file sao lưu về nhé.',
  'save.failed.unknown': 'Lưu chưa được. Hãy tải file sao lưu về nhé.',
  'save.failed.action': 'Sao lưu',

  'profiles.title': 'Ai đang chơi nào?',
  'profiles.empty': 'Chưa có người chơi nào. Tạo một người chơi để bắt đầu nhé!',
  'profiles.new': 'Người chơi mới',
  'profiles.restore': 'Khôi phục từ file sao lưu',
  'profiles.rename': 'Đổi tên {name}',
  'profiles.delete': 'Xoá {name}',
  'profiles.play': 'Chơi với tên {name}',
  'profiles.softLimit': 'Máy này đã có {n} người chơi rồi. Nhiều lắm rồi đó!',

  'create.title': 'Tạo người chơi mới',
  'create.nameLabel': 'Biệt danh',
  'create.nameHint': 'Từ 2 đến 16 ký tự. Đừng dùng tên thật của bạn nhé.',
  'create.random': 'Tên ngẫu nhiên',
  'create.avatarLabel': 'Chọn một người bạn',
  'create.submit': 'Bắt đầu',
  'create.errorName': 'Biệt danh cần từ 2 đến 16 ký tự.',
  'create.errorSave': 'Chưa lưu được người chơi mới.',

  'rename.title': 'Đổi biệt danh',
  'rename.submit': 'Lưu',

  'delete.title': 'Xoá {name}?',
  'delete.step1':
    'Việc này sẽ xoá mọi thứ {name} đã làm trên máy này. Hãy tải file sao lưu trước để sau này có thể lấy lại.',
  'delete.exportFirst': 'Sao lưu trước',
  'delete.next': 'Mình vẫn muốn xoá',
  'delete.step2': 'Bạn có chắc không? Xoá {name} rồi thì không lấy lại được.',
  'delete.confirm': 'Có, xoá đi',

  'avatar.owl': 'Cú mèo',
  'avatar.fox': 'Cáo',
  'avatar.cat': 'Mèo',
  'avatar.dog': 'Chó',
  'avatar.panda': 'Gấu trúc',
  'avatar.rabbit': 'Thỏ',
  'avatar.penguin': 'Chim cánh cụt',
  'avatar.tiger': 'Hổ',
  'avatar.koala': 'Koala',
  'avatar.frog': 'Ếch',
  'avatar.lion': 'Sư tử',
  'avatar.bear': 'Gấu',

  'nick.swift': 'Nhanh',
  'nick.brave': 'Dũng Cảm',
  'nick.happy': 'Vui Vẻ',
  'nick.clever': 'Thông Minh',
  'nick.lucky': 'May Mắn',
  'nick.sunny': 'Rạng Rỡ',
  'nick.speedy': 'Tốc Độ',
  'nick.cheerful': 'Hớn Hở',

  'home.greeting': 'Chào {name}!',
  'home.empty': 'Bản đồ hành trình sắp ra mắt. Người chơi của bạn đã sẵn sàng!',
  'home.switch': 'Đổi người chơi',
  'home.backup': 'Sao lưu',
  'home.lastBackup.never': 'Sao lưu gần nhất: chưa lần nào',
  'home.lastBackup.today': 'Sao lưu gần nhất: hôm nay',
  'home.lastBackup.days.one': 'Sao lưu gần nhất: {n} ngày trước',
  'home.lastBackup.days.other': 'Sao lưu gần nhất: {n} ngày trước',

  'backup.title': 'Sao lưu và khôi phục',
  'backup.explain':
    'Dữ liệu của bạn được lưu trong trình duyệt trên máy này. Thỉnh thoảng hãy tải file về để không bị mất nếu xoá dữ liệu duyệt web hoặc đổi máy.',
  'backup.exportOne': 'Lưu {name}',
  'backup.exportAll': 'Lưu tất cả người chơi',
  'backup.exportNone': 'Chưa có người chơi nào để lưu.',
  'backup.exported': 'Đã lưu: {file}',
  'backup.restoreTitle': 'Khôi phục từ file',
  'backup.restoreHint': 'Chọn file sao lưu có đuôi .json.',
  'backup.restoreButton': 'Chọn file',
  'backup.back': 'Quay lại',

  'import.error.too-large': 'File này quá lớn (giới hạn 5 MB). Chắc đây không phải file sao lưu.',
  'import.error.not-json': 'Không đọc được file này. Đây có đúng là file sao lưu không?',
  'import.error.wrong-app': 'File này không phải là bản sao lưu của game này.',
  'import.error.wrong-format': 'File này của game nhưng không phải bản sao lưu người chơi.',
  'import.error.bad-version': 'File sao lưu này có vẻ bị hỏng (thiếu số phiên bản).',
  'import.error.newer-version':
    'Bản sao lưu này được tạo bởi phiên bản game mới hơn. Hãy cập nhật game trước nhé.',
  'import.error.no-profiles': 'Trong file này không có người chơi nào đọc được.',
  'import.error.read': 'Không mở được file.',
  'import.nothingChanged': 'Chưa có gì bị thay đổi.',
  'import.title': 'Kiểm tra trước khi khôi phục',
  'import.fileDate': 'Bản sao lưu tạo ngày {date}',
  'import.checksum': 'File này có thể đã bị hỏng hoặc bị sửa tay. Bạn vẫn muốn khôi phục chứ?',
  'import.skipped.one': 'Có {n} mục trong file không đọc được nên đã bỏ qua.',
  'import.skipped.other': 'Có {n} mục trong file không đọc được nên đã bỏ qua.',
  'import.repaired.one': 'Đã sửa {n} giá trị lạ khi đọc file.',
  'import.repaired.other': 'Đã sửa {n} giá trị lạ khi đọc file.',
  'import.isNew': 'Người chơi mới trên máy này',
  'import.exists': 'Người chơi này đã có trên máy. Mình làm gì đây?',
  'import.merge': 'Gộp (giữ phần tốt nhất của cả hai)',
  'import.replace': 'Thay thế (chỉ dùng dữ liệu trong file)',
  'import.streak': 'Chuỗi ngày: {n}',
  'import.units.one': 'Đã qua {n} bài',
  'import.units.other': 'Đã qua {n} bài',
  'import.badges.one': '{n} huy hiệu',
  'import.badges.other': '{n} huy hiệu',
  'import.confirm': 'Khôi phục',
  'import.confirmAnyway': 'Vẫn khôi phục',
  'import.done.one': 'Đã khôi phục {n} người chơi.',
  'import.done.other': 'Đã khôi phục {n} người chơi.',
  'import.failed': 'Chưa lưu được {name}. Những phần khác không bị mất.',
};
