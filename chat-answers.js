import { cash, normalize } from './ui.js';

export const questions = [
  ['prices', '💰', 'Cho tôi xem bảng giá các dịch vụ nhé!', 'Tôi muốn xem bảng giá dịch vụ'],
  ['shop', '🏪', 'Hộ kinh doanh như tôi nên bắt đầu từ đâu?', 'Tôi là hộ kinh doanh, nên dùng dịch vụ nào?'],
  ['viettel-ca', '✍️', 'Chữ ký số cấp mới và gia hạn giá bao nhiêu?', 'Đăng ký chữ ký số giá bao nhiêu?'],
  ['sinvoice', '🧾', 'Đăng ký hóa đơn điện tử thế nào?', 'Tôi muốn đăng ký hóa đơn điện tử'],
  ['contact', '📞', 'Tôi muốn trao đổi trực tiếp với anh Trí', 'Tôi muốn gặp chuyên viên tư vấn'],
  ['tendoo', '🛒', 'Tendoo giúp tôi quản lý cửa hàng thế nào?', 'Phần mềm bán hàng Tendoo có tính năng gì?'],
  ['vcontract', '📑', 'Tôi có thể ký hợp đồng từ xa không?', 'Hợp đồng điện tử sử dụng như thế nào?'],
  ['vbhxh', '👥', 'Gói kê khai BHXH cho nhân viên giá bao nhiêu?', 'Chi phí kê khai BHXH là bao nhiêu?'],
  ['ftth', '🌐', 'Lắp Internet cho công ty cần thông tin gì?', 'Tôi muốn lắp Internet doanh nghiệp'],
  ['offers', '🎁', 'Viettel đang có ưu đãi gì?', 'Hiện có chương trình khuyến mãi nào?']
];

const names = {
  tendoo: 'Tendoo', 'viettel-ca': 'Viettel-CA', vcontract: 'vContract',
  sinvoice: 'S-Invoice', vbhxh: 'vBHXH', ftth: 'Internet'
};
const clean = value => normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
const intents = new Map(questions.flatMap(([key, , ...phrases]) => phrases.map(text => [clean(text), key])));

export function answerFor(question, content) {
  const key = intents.get(clean(question));
  if (content === undefined) return { text: 'Em đang tải thông tin dịch vụ. Anh/chị vui lòng gửi lại sau ít giây.' };
  if (!content) return { text: 'Em chưa tải được dữ liệu mới nhất. Anh/chị vui lòng tải lại trang hoặc bấm “Gọi tư vấn” để xác nhận giá và ưu đãi.' };

  const { contact, services, plans } = content;
  const available = id => services.some(s => s.id === id);
  const contactInfo = `Anh/chị bấm “Gọi tư vấn” để gặp ${contact.person} qua số ${contact.hotline} nhé. Nếu muốn được gọi lại, anh/chị chọn “Đăng ký tư vấn” bên dưới.`;
  const prices = (...ids) => ids.filter(id => available(id) && plans.some(p => p.service === id))
    .map(id => [id, names[id]]);
  if (names[key] && !available(key)) return { text: 'Hiện trang chưa hiển thị dịch vụ này. ' + contactInfo, register: true };

  const service = services.find(s => s.id === key);
  const packages = plans.filter(p => p.service === key);
  const example = group => {
    const plan = packages.find(p => p.group === group);
    return plan ? [plan.name, plan.term, cash(plan.price), plan.vat].filter(Boolean).join(' · ') : '';
  };
  const reply = text => ({ text, prices: prices(key), register: key });
  switch (key) {
    case 'prices': {
      const list = prices(...Object.keys(names));
      return { text: list.length ? 'Dạ, anh/chị chọn dịch vụ bên dưới để xem giá từng gói nhé. Trong bảng giá, anh/chị có thể so sánh chi phí và thời hạn sử dụng.' : contactInfo, prices: list, register: !list.length };
    }
    case 'shop': {
      const suggestions = [
        ['tendoo', 'Tendoo giúp quản lý bán hàng, theo dõi doanh thu và hàng tồn kho.'],
        ['sinvoice', 'S-Invoice giúp lập và gửi hóa đơn điện tử cho khách.'],
        ['viettel-ca', 'Viettel-CA dùng để ký số hồ sơ thuế và tài liệu điện tử.']
      ].filter(([id]) => available(id));
      return {
        text: ['Anh/chị cứ bắt đầu từ việc cửa hàng cần làm nhất nhé.', ...suggestions.map(([, line]) => '• ' + line),
          'Nếu chưa rõ nên chọn gói nào, anh/chị có thể đăng ký để anh Trí tư vấn thêm.'].join('\n'),
        prices: prices(...suggestions.map(([id]) => id)), register: true
      };
    }
    case 'viettel-ca': {
      const fresh = example('new');
      const renewal = example('renew');
      return reply(['Với chữ ký số Viettel-CA dùng USB Token cho tổ chức, anh/chị có thể tham khảo các gói sau.',
        fresh && '• Cấp mới — ' + fresh, renewal && '• Gia hạn — ' + renewal,
        'Anh/chị nhớ so sánh các gói cùng thời hạn nhé.', service.priceNote].filter(Boolean).join('\n'));
    }
    case 'sinvoice': {
      const invoice = example('single');
      return reply(['Anh/chị chọn “Đăng ký tư vấn” bên dưới. Em sẽ mở biểu mẫu và chọn sẵn dịch vụ hóa đơn điện tử S-Invoice.',
        'Anh/chị điền thông tin liên hệ, ghi số hóa đơn dự kiến xuất mỗi tháng rồi gửi yêu cầu nhé.',
        invoice && 'Gói tham khảo — ' + invoice].filter(Boolean).join('\n'));
    }
    case 'contact':
      return { text: contactInfo + ' Nếu tiện nhắn tin hơn, anh/chị có thể quét mã QR TAMMI ở phần liên hệ.', register: true };
    case 'tendoo':
      return reply(['Với Tendoo, anh/chị có thể xem hôm nay bán được bao nhiêu và còn hàng gì trong kho ngay trên phần mềm.',
        ...service.benefits.split('\n').filter(Boolean).map(line => '• ' + line)].join('\n'));
    case 'vcontract':
      return reply('Dạ được ạ! Anh/chị tạo hợp đồng trên vContract, gửi cho đối tác kiểm tra rồi hai bên ký trực tuyến. Sau khi ký, anh/chị có thể tìm lại hợp đồng trên hệ thống. Khi xem bảng giá, anh/chị nhớ kiểm tra cả phí khởi tạo nhé.');
    case 'vbhxh': {
      const insurance = example('new');
      return reply(['Giá vBHXH phụ thuộc vào số lao động, thời hạn và việc cấp mới hay gia hạn.',
        insurance && 'Ví dụ khi đăng ký mới — ' + insurance,
        'Anh/chị xem bảng giá và chọn gói đủ cho số nhân viên cần kê khai nhé.'].filter(Boolean).join('\n'));
    }
    case 'ftth':
      return reply(['Để tư vấn gói Internet phù hợp, anh Trí cần biết khu vực lắp đặt, số thiết bị dùng cùng lúc và nhu cầu chính, chẳng hạn bán hàng hoặc họp video.',
        'Anh/chị chọn “Đăng ký tư vấn” và ghi các thông tin này vào phần nhu cầu nhé.', service.priceNote].filter(Boolean).join('\n'));
    case 'offers': {
      const note = services.find(s => s.id === 'ftth')?.priceNote;
      const bonus = available('tendoo') && plans.find(p => p.service === 'tendoo' && /tặng/i.test(p.name));
      const offers = [note && 'Internet doanh nghiệp\n' + note, bonus && 'Tendoo — ' + bonus.name + ' · ' + cash(bonus.price)].filter(Boolean);
      return { text: [...offers, 'Ưu đãi có thể thay đổi theo thời điểm. Anh/chị bấm “Gọi tư vấn” để anh Trí kiểm tra ưu đãi cho gói mình quan tâm nhé.'].join('\n\n'),
        prices: prices('ftth', 'tendoo') };
    }
    default:
      return { text: 'Em chưa có câu trả lời phù hợp. Anh/chị thử chọn một câu gợi ý ở trên hoặc trao đổi trực tiếp với anh Trí nhé.', register: true };
  }
}
