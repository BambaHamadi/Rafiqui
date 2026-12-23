@import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;600;700;800&display=swap');

:root {
  --bg: #f3f9ff;
  --panel: #ffffff;
  --panel2: #eaf6ff;
  --blue: #159bd7;
  --blue-dark: #087bb8;
  --blue-light: #dff3ff;
  --gold: #d9b66b;
  --text: #18344e;
  --muted: #71879b;
  --line: #dcebf5;
  --green: #20a879;
  --shadow: 0 8px 28px rgba(27, 112, 165, .09);
}

* {
  box-sizing: border-box;
}

html {
  min-height: 100%;
  background: var(--bg);
}

body {
  margin: 0;
  background: linear-gradient(180deg, #fafdff, #edf7ff);
  color: var(--text);
  font-family: Tajawal, Arial, sans-serif;
  min-height: 100vh;
}

button, input {
  font: inherit;
}

button {
  cursor: pointer;
}

.hidden {
  display: none !important;
}

/* شاشة البداية */

.splash {
  position: fixed;
  inset: 0;
  z-index: 20;
  background: #071d3d;
  display: grid;
  place-items: center;
  overflow: hidden;
  isolation: isolate;
}

.splash-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
  object-position: center center;
  background: #071d3d;
}

.splash-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    0deg,
    rgba(4, 22, 47, .94),
    rgba(4, 22, 47, .08) 75%
  );
  pointer-events: none;
}

/* تثبيت مساحة الشعار ومنع CLS */

.splash-brand {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 427px;
  min-height: 427px;
  padding: 20px 15px 85px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 7px;
  text-align: center;
  flex-shrink: 0;
  text-shadow: 0 2px 12px #000;
}

.brand-logo {
  display: block;
  width: 110px;
  height: 110px;
  min-width: 110px;
  min-height: 110px;
  object-fit: contain;
  flex-shrink: 0;
  margin: 0 auto;
}

.splash-brand strong {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 2px;
  color: #fff;
}

.splash-brand span {
  color: #b9e7ff;
  font-size: 19px;
  font-weight: 700;
}

/* التحميل لا يؤثر على مكان الشعار */

#loadingPhase {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  min-height: 70px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 5px;
}

#loadingPhase[hidden] {
  display: none !important;
}

#loadingPhase p,
#loadingPhase small {
  margin: 0;
  color: white;
}

.loader {
  width: 38px;
  height: 4px;
  border-radius: 5px;
  background: linear-gradient(90deg, #62caff 50%, #ffffff44 50%);
  animation: load 1s infinite alternate;
}

@keyframes load {
  to {
    transform: scaleX(.45);
    opacity: .5;
  }
}

.fade-out {
  opacity: 0;
  transition: opacity .45s;
}

.flag-stripes {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  height: 4px;
}

.stripe-red {
  flex: 1;
  background: #dc3030;
}

.stripe-green {
  flex: 1;
  background: #159c59;
}

/* التطبيق الرئيسي */

.app {
  max-width: 520px;
  margin: auto;
  padding: 22px 18px 105px;
  min-height: 100vh;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 6px 0 24px;
}

.topbar h1 {
  font-size: 24px;
  font-weight: 800;
  margin: 2px 0;
  letter-spacing: 1px;
  color: #087bb8;
}

.topbar h1 b {
  color: #48b9eb;
}

.eyebrow,
.muted {
  color: var(--muted);
}

.eyebrow {
  font-size: 13px;
}

.icon-btn {
  border: 1px solid var(--line);
  border-radius: 50%;
  width: 44px;
  height: 44px;
  background: white;
  color: var(--blue);
  font-size: 23px;
  box-shadow: var(--shadow);
}

/* البطاقات */

.panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 20px;
  box-shadow: var(--shadow);
}

.panel h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  color: var(--text);
}

/* تسجيل الدخول */

.auth-panel {
  margin-top: 12px;
}

.auth-logo {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 18px;
}

.auth-logo img {
  width: 100px;
  height: 100px;
  object-fit: contain;
  display: block;
}

.form {
  display: grid;
  gap: 14px;
}

.form h2 {
  text-align: center;
}

.form p {
  margin: 0 0 4px;
}

.field,
.form label {
  display: grid;
  gap: 7px;
  font-size: 14px;
  color: var(--text);
}

.form input {
  width: 100%;
  min-height: 49px;
  padding: 13px 14px;
  background: #f7fbff;
  border: 1px solid #d9eaf6;
  border-radius: 13px;
  color: var(--text);
  outline: none;
  transition: border-color .2s, box-shadow .2s;
}

.form input:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px #159bd719;
}

.form input::placeholder {
  color: #9aafc0;
}

.link-btn {
  border: 0;
  background: transparent;
  color: var(--blue-dark);
  padding: 7px;
  text-align: right;
}

.link-btn.strong {
  font-weight: 800;
}

.primary,
.secondary {
  border: 0;
  border-radius: 14px;
  padding: 14px 16px;
  font-weight: 800;
  cursor: pointer;
  transition: transform .2s, opacity .2s;
}

.primary {
  background: linear-gradient(110deg, #078bc9, #43b9ed);
  color: white;
  margin-top: 5px;
  box-shadow: 0 7px 18px #159bd72c;
}

.primary.big {
  min-height: 52px;
  font-size: 16px;
}

.primary:active,
.secondary:active {
  transform: scale(.98);
}

.primary:disabled {
  opacity: .6;
}

.secondary {
  background: #e6f5ff;
  color: #087bb8;
  border: 1px solid #cce9fa;
}

.tiny {
  font-size: 12px;
  line-height: 1.7;
}

.message {
  font-size: 13px;
  line-height: 1.5;
}

.message.error {
  color: #dc4545;
}

.message.success {
  color: #168b60;
}

/* بطاقة الرصيد */

.balance-card {
  position: relative;
  overflow: hidden;
  background: linear-gradient(120deg, #087bb8, #159bd7 65%, #54c6f2);
  border: 0;
  border-radius: 24px;
  padding: 25px 22px;
  margin-bottom: 27px;
  box-shadow: 0 14px 30px #159bd72b;
  color: white;
}

.balance-card::after {
  content: "";
  position: absolute;
  width: 180px;
  height: 180px;
  border: 1px solid #ffffff25;
  border-radius: 50%;
  left: -65px;
  top: -85px;
}

.balance-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #eaf8ff;
  font-size: 13px;
  gap: 8px;
}

.demo-tag {
  color: white;
  border: 1px solid #ffffff65;
  border-radius: 20px;
  padding: 4px 9px;
  font-size: 11px;
}

.balance-card strong {
  display: block;
  font-size: 34px;
  color: #fff;
  margin: 20px 0 9px;
  font-weight: 800;
}

.wallet-no {
  font-size: 13px;
  color: #d9f2ff;
}

/* الخدمات المصرفية */

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 2px 15px;
}

.section-head h2 {
  font-size: 19px;
  margin: 0;
  color: var(--text);
  font-weight: 800;
}

.section-head span {
  font-size: 12px;
}

.services {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
}

.service {
  min-height: 110px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: white;
  color: var(--text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  cursor: pointer;
  box-shadow: 0 4px 13px #0b7fbd0b;
  transition: .2s;
}

.service:active {
  background: var(--blue-light);
  transform: scale(.97);
}

.service i {
  font-style: normal;
  font-size: 25px;
  color: var(--blue);
  width: 46px;
  height: 46px;
  border-radius: 15px;
  background: #e5f5ff;
  display: grid;
  place-items: center;
}

.service span {
  font-size: 13px;
  font-weight: 700;
  text-align: center;
}

/* حسابي والصورة الشخصية */

.profile-panel {
  margin-top: 23px;
  text-align: center;
}

.profile-photo-wrap {
  width: 112px;
  height: 112px;
  margin: 0 auto 14px;
  overflow: hidden;
  border-radius: 50%;
  border: 4px solid #bce9ff;
  box-shadow: 0 5px 18px #159bd725;
  background: #eaf6ff;
}

.profile-photo {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  object-position: center 25%;
}

.profile-panel p {
  margin: 10px 0;
}

.profile-panel .secondary {
  margin-top: 10px;
  width: 100%;
}

/* القائمة السفلية */

.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 15;
  max-width: 520px;
  margin: auto;
  display: flex;
  justify-content: space-around;
  background: rgba(255, 255, 255, .96);
  border-top: 1px solid var(--line);
  padding: 11px 20px calc(11px + env(safe-area-inset-bottom));
  backdrop-filter: blur(16px);
}

.bottom-nav button {
  border: 0;
  background: transparent;
  color: #91a5b6;
  display: grid;
  gap: 3px;
  justify-items: center;
  font-size: 22px;
}

.bottom-nav span {
  font-size: 11px;
  font-weight: 700;
}

.bottom-nav .nav-active {
  color: var(--blue);
}

/* الدعم والخدمات */

.back {
  border: 0;
  background: transparent;
  color: var(--blue-dark);
  margin-bottom: 18px;
  font-weight: 800;
  font-size: 15px;
}

.whatsapp {
  display: grid;
  gap: 8px;
  text-decoration: none;
  text-align: center;
  background: #20a879;
  color: white;
  border-radius: 15px;
  padding: 17px;
  margin: 22px 0;
  font-weight: 700;
}

/* الإشعارات */

.notice {
  position: fixed;
  bottom: 85px;
  left: 16px;
  right: 16px;
  max-width: 480px;
  margin: auto;
  background: #ffffff;
  border: 1px solid var(--line);
  color: var(--text);
  padding: 14px 16px;
  border-radius: 14px;
  opacity: 0;
  transform: translateY(8px);
  transition: .2s;
  pointer-events: none;
  text-align: center;
  z-index: 30;
  box-shadow: var(--shadow);
}

.notice.show {
  opacity: 1;
  transform: translateY(0);
}

/* الشاشات الصغيرة */

@media (max-width: 360px) {
  .app {
    padding-left: 12px;
    padding-right: 12px;
  }

  .services {
    gap: 7px;
  }

  .service {
    min-height: 100px;
  }

  .service span {
    font-size: 12px;
  }

  .balance-card strong {
    font-size: 29px;
  }
}

@media (min-width: 600px) {
  .app {
    padding-top: 35px;
  }
}
