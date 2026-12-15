import { cash, normalize } from './ui.js';

export const questions = [
  ['prices', '💰', 'Tôi muốn xem bảng giá dịch vụ'],
  ['shop', '🏪', 'Tôi là hộ kinh doanh, nên dùng dịch vụ nào?'],
  ['viettel-ca', '✍️', 'Đăng ký chữ ký số giá bao nhiêu?'],
  ['sinvoice', '🧾', 'Tôi muốn đăng ký hóa đơn điện tử'],
  ['contact', '📞', 'Tôi muốn gặp chuyên viên tư vấn'],
  ['tendoo', '🛒', 'Phần mềm bán hàng Tendoo có tính năng gì?'],
  ['vcontract', '📑', 'Hợp đồng điện tử sử dụng như thế nào?'],
  ['vbhxh', '👥', 'Chi phí kê khai BHXH là bao nhiêu?'],
  ['ftth', '🌐', 'Tôi muốn lắp Internet doanh nghiệp'],
  ['offers', '🎁', 'Hiện có chương trình khuyến mãi nào?']
];

const names = {
  tendoo: 'Tendoo', 'viettel-ca': 'Viettel-CA', vcontract: 'vContract',
  sinvoice: 'S-Invoice', vbhxh: 'vBHXH', ftth: 'Internet'
};
const clean = value => normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
const intents = new Map(questions.map(([key, , question]) => [clean(question), key]));

export function answerFor(question, content) {
  const key = intents.get(clean(question));
  if (content === undefined) return { text: 'Em đang tải thông tin dịch vụ. Anh/chị vui lòng gửi lại sau ít giây.' };
  if (!content) return { text: 'Em chưa tải được dữ liệu mới nhất. Anh/chị vui lòng tải lại trang hoặc bấm “Gọi tư vấn” để xác nhận giá và ưu đãi.' };

  const { contact, services, plans } = content;
  const available = id => services.some(s => s.id === id);
  const contactInfo = 'Anh/chị có thể bấm “Gọi tư vấn” để liên hệ ' + contact.person + ' qua số ' + contact.hotline + ' hoặc đăng ký để được gọi lại.';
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
      return { text: list.length ? 'Anh/chị chọn dịch vụ bên dưới để xem từng gói, giá và điều kiện áp dụng nhé.' : contactInfo, prices: list };
    }
    case 'shop':
      return {
        text: 'Nếu cần quản lý bán hàng và tồn kho, anh/chị có thể bắt đầu với Tendoo. Nếu cần xuất hóa đơn, hãy xem thêm S-Invoice. Viettel-CA phù hợp khi cần ký số hồ sơ thuế. Anh/chị chỉ cần chọn dịch vụ phù hợp với công việc của mình.',
        prices: prices('tendoo', 'sinvoice', 'viettel-ca')
      };
    case 'viettel-ca':
      return reply(['Giá Viettel-CA cho tổ chức dùng USB Token phụ thuộc thời hạn và hình thức đăng ký.',
        example('new') && 'Cấp mới: ' + example('new'),
        example('renew') && 'Gia hạn: ' + example('renew'),
        service.priceNote].filter(Boolean).join('\n'));
    case 'sinvoice':
      return reply(['S-Invoice giúp anh/chị lập, gửi và tra cứu hóa đơn điện tử. Hãy ước tính số hóa đơn cần xuất để chọn gói.',
        example('single') && 'Ví dụ: ' + example('single'),
        'Bấm “Đăng ký tư vấn”, điền thông tin và gửi yêu cầu để được hướng dẫn đăng ký.'].filter(Boolean).join('\n'));
    case 'contact':
      return { text: contactInfo + ' Anh/chị cũng có thể quét mã QR TAMMI trong phần liên hệ trên trang.', register: true };
    case 'tendoo':
      return reply(['Tendoo giúp anh/chị quản lý cửa hàng. Các tính năng gồm', ...service.benefits.split('\n').filter(Boolean).map(line => '• ' + line)].join('\n'));
    case 'vcontract':
      return reply('Với vContract, anh/chị soạn hợp đồng, gửi cho đối tác xem và ký trực tuyến. Sau khi ký, hai bên có thể tra cứu hợp đồng mà không cần gặp mặt. Khi chọn gói, anh/chị nên xem số hợp đồng và phí khởi tạo.');
    case 'vbhxh':
      return reply(['Chi phí vBHXH tùy số lao động, thời hạn và việc cấp mới hay gia hạn.',
        example('new') && 'Ví dụ cấp mới: ' + example('new'),
        'Anh/chị chọn gói có hạn mức phù hợp với số nhân viên cần kê khai.'].filter(Boolean).join('\n'));
    case 'ftth':
      return reply(['Để lắp Internet doanh nghiệp, anh/chị bấm “Đăng ký tư vấn” và ghi khu vực lắp đặt, số thiết bị cùng nhu cầu sử dụng. Chuyên viên sẽ tư vấn tốc độ và kiểm tra khả năng lắp đặt.', service.priceNote].filter(Boolean).join('\n'));
    case 'offers': {
      const note = services.find(s => s.id === 'ftth')?.priceNote;
      const bonus = plans.find(p => p.service === 'tendoo' && /tặng/i.test(p.name));
      return { text: [note && 'Internet doanh nghiệp\n' + note, bonus && 'Tendoo: ' + bonus.name + ' · ' + cash(bonus.price),
        'Anh/chị bấm “Gọi tư vấn” để xác nhận ưu đãi áp dụng tại thời điểm đăng ký.'].filter(Boolean).join('\n'),
        prices: prices('ftth', 'tendoo') };
    }
    default:
      return { text: 'Em chưa có câu trả lời phù hợp. Anh/chị có thể chọn một câu hỏi gợi ý ở trên. ' + contactInfo, register: true };
  }
}
