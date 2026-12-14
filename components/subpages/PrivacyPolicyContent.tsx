"use client";

import TransitionLink from "@/components/site/TransitionLink";
import { useLocale } from "@/components/site/LocaleProvider";
import { ContactTrigger } from "@/components/site/ContactProvider";
import styles from "./PrivacyPolicyContent.module.css";

export default function PrivacyPolicyContent() {
  const { t } = useLocale();

  return (
    <article className={styles.page}>
      <p className={styles.eyebrow}>{t("法律 / 隐私", "LEGAL / PRIVACY")}</p>
      <h1 className={styles.title}>{t("隐私说明", "Privacy policy")}</h1>
      <p className={styles.intro}>
        {t(
          "页面没有账号注册或站内提交表单，浏览本站无需在页面中填写个人资料。",
          "This page describes the interactions in this portfolio demo. There is no account registration or on-site submission form, and browsing this site does not require you to enter personal information on the page.",
        )}
      </p>

      <section className={styles.section} aria-labelledby="privacy-contact-title">
        <h2 id="privacy-contact-title">{t("联系我", "Contact me")}</h2>
        <p>
          {t(
            "联系面板使用示例数据。复制操作只将选中的示例文字写入你的剪贴板。",
            "The contact panel uses sample data. Copying writes the selected sample text to your clipboard.",
          )}
        </p>
        <ContactTrigger className={styles.inlineLink}>
          {t("打开联系面板", "Open contact panel")}
        </ContactTrigger>
      </section>

      <section className={styles.section} aria-labelledby="privacy-language-title">
        <h2 id="privacy-language-title">{t("语言偏好", "Language preference")}</h2>
        <p>
          {t(
            "切换语言后，浏览器会在本地保存你的选择，方便下次访问时使用。清除本站数据即可重置。",
            "When you switch languages, your browser saves that choice locally for future visits. Clear this site’s data to reset it.",
          )}
        </p>
      </section>

      <p className={styles.note}>
        {t(
          "本页只描述本站当前可见的页面交互。网站托管服务的运行规则由相应服务提供方说明。",
          "This page describes only the interactions currently visible on this site. The hosting provider describes its own service operations.",
        )}
      </p>
      <TransitionLink className={styles.homeLink} href="/">
        {t("返回首页", "Back to home")} <span aria-hidden="true">↗</span>
      </TransitionLink>
    </article>
  );
}
