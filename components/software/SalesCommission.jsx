import { Fragment, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { mountSalesCommission } from "./SalesCommissionViews.jsx";

export default function SalesCommission({ section, admin, api, notify }) {
  const root = useRef(null);
  const [view, setView] = useState({ revision: 0, content: null });

  useEffect(() => {
    const controller = new AbortController();
    const element = root.current;
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      mountSalesCommission(element, {
        section,
        admin,
        api,
        notify,
        signal: controller.signal,
        renderContent(content) {
          if (!controller.signal.aborted) {
            flushSync(() =>
              setView((previous) => ({
                revision: previous.revision + 1,
                content,
              })),
            );
          }
        },
      });
    });
    return () => controller.abort();
  }, [section, admin, api, notify]);

  return (
    <section ref={root} id="salesWorkspace" className="sales-workspace">
      <Fragment key={view.revision}>{view.content}</Fragment>
    </section>
  );
}
