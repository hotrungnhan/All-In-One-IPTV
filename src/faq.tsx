import type { ReactNode } from 'react';

const keeneticProxy = 'https://support.keenetic.com/hero-dsl/kn-2410/en/19092-udp-proxy.html';
const keeneticIptv = 'https://support.keenetic.com/sprinter-se/kn-3712/en/13775-setting-up-an-iptv-connection.html';
const openWrtIptv = 'https://openwrt.org/docs/guide-user/network/wan/udp_multicast';

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="faq-summary flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3.5 font-semibold">
        {title}
        <span aria-hidden="true" className="mr-1 size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-action transition-transform group-open:-rotate-135 motion-reduce:transition-none" />
      </summary>
      <div className="faq-answer space-y-3 pb-5 text-sm leading-6 text-muted">{children}</div>
    </details>
  );
}

export default function Faq() {
  return (
    <section className="panel mt-5" aria-labelledby="faq-title">
      <h2 id="faq-title" className="mb-3 text-xl font-bold tracking-tight">Câu hỏi thường gặp</h2>

      <Question title="udpxy là gì?">
        <p>
          udpxy nhận luồng IPTV multicast từ nhà mạng và chuyển tiếp qua HTTP trong mạng nội bộ.
          Nhờ vậy, TV hoặc ứng dụng chỉ hỗ trợ phát HTTP vẫn có thể xem các kênh multicast.
          Nếu udpxy chạy ở cổng <code>4022</code>, nhập địa chỉ LAN của thiết bị chạy udpxy vào trình tạo playlist,
          ví dụ <code>http://192.168.1.1:4022</code>. <a href={keeneticProxy}>Tài liệu UDP proxy của Keenetic</a>
        </p>
      </Question>

      <Question title="Router nào hỗ trợ udpxy?">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Keenetic</strong> hỗ trợ trên các mẫu và phiên bản KeeneticOS có thành phần{' '}
            <strong>UDP-to-HTTP proxy (udpxy)</strong>. Cài thành phần này rồi bật <strong>UDPXY Server</strong>{' '}
            trong <strong>Applications</strong>. <a href={keeneticProxy}>Hướng dẫn Keenetic</a>
          </li>
          <li>
            <strong>OpenWrt</strong> có gói <code>udpxy</code>. Kiểm tra gói có sẵn cho thiết bị và bản OpenWrt của bạn,
            rồi cấu hình udpxy nhận luồng từ giao diện mạng IPTV. <a href={openWrtIptv}>Hướng dẫn multicast của OpenWrt</a>
          </li>
        </ul>
      </Question>

      <Question title="Nguồn HTTP và UDP khác nhau thế nào?">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-canvas p-3.5">
            <dt className="font-semibold text-ink">HTTP</dt>
            <dd>Ứng dụng mở luồng <code>http://</code> hoặc <code>https://</code> từ máy chủ phát. Nguồn này không cần udpxy và thường dùng được qua các nhà mạng khác nhau nếu truy cập được máy chủ nguồn.</dd>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3.5">
            <dt className="font-semibold text-ink">UDP</dt>
            <dd>Ứng dụng nhận luồng multicast từ mạng IPTV. FPT dùng <code>udp://</code>, còn Viettel và VNPT/MyTV dùng <code>rtp://</code>. Bật udpxy để ứng dụng nhận các luồng này qua HTTP.</dd>
          </div>
        </dl>
      </Question>

      <Question title="Vì sao nguồn UDP phải dùng đúng nhà mạng?">
        <p>
          Các luồng trong danh sách UDP được phát trong mạng IPTV riêng của từng nhà mạng và không được định tuyến
          qua Internet công cộng. Vì vậy, chọn FPT, Viettel hoặc VNPT/MyTV theo đường truyền IPTV mà router đang kết nối.
          Router phải nhận được multicast từ đúng mạng hoặc VLAN IPTV. udpxy chỉ chuyển tiếp luồng mà router đã nhận được.
        </p>
      </Question>

      <Question title="Nguồn UDP không phát trên Keenetic thì kiểm tra gì?">
        <ol className="list-decimal space-y-4 pl-5">
          <li>
            Bật <strong>UDPXY Server</strong> trong <strong>Applications</strong> và kiểm tra trạng thái{' '}
            <strong>Running</strong>. Với cấu hình trong ảnh, mục <strong>Connect via</strong> phải chọn{' '}
            <strong>Ethernet connection (IPoE)</strong>. Cổng mặc định là <code>4022</code>.
            <figure className="mt-3">
              <img
                className="w-full max-w-xl rounded-lg border border-line"
                src="/keenetic-udpxy-ipoe.png"
                alt="Keenetic UDPXY Server dùng cổng TCP 4022 và kết nối Ethernet IPoE"
                width={1432}
                height={1226}
                loading="lazy"
              />
              <figcaption className="mt-1.5 text-xs">Keenetic · UDPXY Server và cổng TCP</figcaption>
            </figure>
          </li>
          <li>
            Trong <strong>Home segment → Other Settings</strong>, bật <strong>IGMP Proxy</strong>.
            Đặt <strong>IPTV Service connection</strong> thành <strong>Ethernet connection (IPoE)</strong>{' '}
            và chọn <strong>IGMPv3 (Auto)</strong> tại <strong>Protocol to provider</strong>.
            <figure className="mt-3">
              <img
                className="w-full max-w-xl rounded-lg border border-line"
                src="/keenetic-igmpv3.png"
                alt="Keenetic bật IGMP Proxy, chọn Ethernet IPoE và giao thức IGMPv3 Auto"
                width={1432}
                height={1226}
                loading="lazy"
              />
              <figcaption className="mt-1.5 text-xs">Keenetic · IGMP Proxy và IGMPv3 (Auto)</figcaption>
            </figure>
          </li>
          <li>
            Kiểm tra TV có truy cập được địa chỉ LAN và cổng udpxy, đã chọn đúng nhà mạng trong playlist,
            và đường IPTV có đúng VLAN nếu nhà mạng yêu cầu. Nếu nhà mạng cấp IPTV trên giao diện riêng,
            hãy dùng chính giao diện nhận multicast ở cả hai mục kết nối. <a href={keeneticIptv}>Hướng dẫn IPTV của Keenetic</a>
          </li>
        </ol>
      </Question>
    </section>
  );
}
