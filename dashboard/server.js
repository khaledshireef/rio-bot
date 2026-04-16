const express = require('express');
const { getBotIcon } = require('../bot/helpers/embedFactory');

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return header.split(';').reduce((cookies, part) => {
    const [name, ...value] = part.split('=');
    if (!name) return cookies;
    cookies[name.trim()] = decodeURIComponent(value.join('=').trim());
    return cookies;
  }, {});
}

function createDashboardServer(client, bankStore, {
  dashboardSecret,
  dashboardPort,
  dashboardUrl,
}) {
  const app = express();
  const DASHBOARD_URL = dashboardUrl || `http://localhost:${dashboardPort}/dashboard`;

  app.use(express.urlencoded({ extended: true }));

  function isAdminKey(key) {
    return key === dashboardSecret;
  }

  function getAuthKey(req) {
    const cookies = parseCookies(req);
    return req.body.key || req.query.key || cookies.zx_admin_dashboard || '';
  }

  function setAuthCookie(res) {
    res.setHeader('Set-Cookie', `zx_admin_dashboard=${encodeURIComponent(dashboardSecret)}; Path=/; HttpOnly; SameSite=Lax`);
  }

  function renderLoginPage(error = '') {
    return `
      <html lang="ar">
        <head>
          <meta charset="UTF-8" />
          <title>ZX Bank Dashboard</title>
          <style>
            body { background: linear-gradient(180deg, #020617 0%, #111827 100%); color: #e2e8f0; font-family: Tahoma, Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
            .card { width: 92%; max-width: 480px; background: rgba(15,23,42,0.96); border: 1px solid rgba(100,116,139,0.26); border-radius: 22px; padding: 32px; box-shadow: 0 30px 60px rgba(15,23,42,0.45); }
            h1 { margin: 0 0 16px; font-size: 28px; color: #e2e8f0; }
            p { color: #94a3b8; margin: 0 0 22px; }
            input { width: 100%; padding: 14px 16px; border-radius: 14px; border: 1px solid #334155; background: #0f172a; color: #f8fafc; margin-bottom: 16px; font-size: 15px; }
            button { width: 100%; padding: 14px 16px; border: none; border-radius: 14px; background: #6366f1; color: white; font-size: 16px; cursor: pointer; transition: transform .15s ease, background .15s ease; }
            button:hover { transform: translateY(-1px); background: #4f46e5; }
            .error { color: #f87171; margin-bottom: 14px; }
            .hint { font-size: 13px; color: #94a3b8; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>لوحة المشرفين لـ ZX Bank</h1>
            <p>استخدم الرابط الدائم: <strong>${DASHBOARD_URL}</strong></p>
            ${error ? `<div class="error">${error}</div>` : ''}
            <form method="POST" action="/login">
              <input type="password" name="key" placeholder="كلمة سر المشرف" required />
              <button type="submit">دخول</button>
            </form>
            <div class="hint">يمكنك الدخول ومشاركة الرابط مع المشرفين فقط.</div>
          </div>
        </body>
      </html>
    `;
  }

  function renderDashboardPage(key) {
    const users = bankStore.getBankEntries()
      .map(([id, data]) => ({ id, zx: data.zx, lastDaily: data.lastDaily }))
      .sort((a, b) => b.zx - a.zx);

    const totalUsers = users.length;
    const totalZx = users.reduce((sum, user) => sum + user.zx, 0);
    const richest = users[0] || { id: 'لا يوجد', zx: 0 };

    const rows = users.map((user, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${user.id}</td>
          <td>${user.zx}</td>
          <td>${user.lastDaily ? new Date(user.lastDaily).toLocaleString('ar-EG') : 'لم يسحب يومي'}</td>
          <td>
            <form method="POST" action="/dashboard/delete" style="margin:0;">
              <input name="key" type="hidden" value="${key}" />
              <input name="userId" type="hidden" value="${user.id}" />
              <button type="submit" style="background:#ef4444;color:#fff;border:none;border-radius:10px;padding:8px 12px;cursor:pointer;">حذف</button>
            </form>
          </td>
        </tr>
      `).join('');

    const dashboardIcon = getBotIcon(client);
    return `
      <html lang="ar">
        <head>
          <meta charset="UTF-8" />
          <title>ZX Bank Dashboard</title>
          <style>
            body { background: #020617; color: #e2e8f0; margin: 0; font-family: Tahoma, Arial, sans-serif; }
            .topbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 32px; background: linear-gradient(135deg, #1d4ed8, #4f46e5); }
            .brand { display: flex; align-items: center; gap: 14px; }
            .brand img { width: 54px; height: 54px; border-radius: 20px; border: 2px solid rgba(255,255,255,0.22); background: #111827; }
            .topbar h1 { margin: 0; font-size: 24px; }
            .btn-logout { color: #e2e8f0; text-decoration: none; background: rgba(255,255,255,0.16); padding: 10px 16px; border-radius: 12px; transition: background .2s ease; }
            .btn-logout:hover { background: rgba(255,255,255,0.26); }
            .container { padding: 28px 32px; display: grid; gap: 24px; }
            .summary { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
            .card { background: rgba(15,23,42,0.95); border: 1px solid rgba(100,116,139,0.25); border-radius: 22px; padding: 22px; box-shadow: 0 24px 50px rgba(15,23,42,0.25); }
            .card h2 { margin: 0 0 12px; font-size: 20px; }
            .metric { font-size: 42px; font-weight: 700; margin: 8px 0 0; color: #f8fafc; }
            .metric-small { color: #94a3b8; font-size: 14px; margin-top: 6px; }
            .panel { display: grid; gap: 20px; grid-template-columns: 1.4fr 1fr; }
            form { display: grid; gap: 14px; }
            input, select { width: 100%; padding: 14px 16px; border-radius: 14px; border: 1px solid #334155; background: #0f172a; color: #f8fafc; }
            button { padding: 14px 16px; border: none; border-radius: 14px; background: #6366f1; color: white; font-size: 15px; cursor: pointer; transition: transform .15s ease, background .15s ease; }
            button:hover { transform: translateY(-1px); background: #4f46e5; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { padding: 14px 12px; text-align: left; border-bottom: 1px solid rgba(100,116,139,0.25); }
            th { color: #c7d2fe; font-weight: 600; }
            tbody tr:hover { background: rgba(99,102,241,0.12); }
            .hint { margin-top: 8px; color: #94a3b8; font-size: 13px; }
            @media (max-width: 900px) { .panel { grid-template-columns: 1fr; } }
          </style>
        </head>
        <body>
          <div class="topbar">
            <div class="brand">
              <img src="${dashboardIcon}" alt="Bot Avatar" />
              <h1>لوحة تحكم ZX Bank</h1>
            </div>
            <a class="btn-logout" href="/logout">خروج</a>
          </div>
          <div class="container">
            <div class="summary">
              <div class="card">
                <h2>إجمالي المستخدمين</h2>
                <div class="metric">${totalUsers}</div>
                <div class="metric-small">عدد الحسابات المسجلة في النظام</div>
              </div>
              <div class="card">
                <h2>إجمالي zx</h2>
                <div class="metric">${totalZx}</div>
                <div class="metric-small">مجموع العملات الموجودة في الحسابات</div>
              </div>
              <div class="card">
                <h2>أغنى عضو</h2>
                <div class="metric">${richest.zx}</div>
                <div class="metric-small">معرف: ${richest.id}</div>
              </div>
            </div>

            <div class="panel">
              <div class="card">
                <h2>تحديث رصيد مستخدم</h2>
                <form method="POST" action="/dashboard/update">
                  <input name="key" type="hidden" value="${key}" />
                  <input name="userId" placeholder="معرف المستخدم" required />
                  <input name="amount" type="number" placeholder="الكمية" required />
                  <select name="action">
                    <option value="add">إضافة</option>
                    <option value="subtract">سحب</option>
                    <option value="set">تعيين رصيد</option>
                  </select>
                  <button type="submit">تحديث الرصيد</button>
                </form>
                <p class="hint">ادخل ID المستخدم واضغط تحديث، وسهل استعماله للمشرفين.</p>
              </div>
              <div class="card">
                <h2>حذف مستخدم</h2>
                <form method="POST" action="/dashboard/delete">
                  <input name="key" type="hidden" value="${key}" />
                  <input name="userId" placeholder="معرف المستخدم للحذف" required />
                  <button type="submit" style="background:#ef4444;">حذف المستخدم</button>
                </form>
                <p class="hint">اكتب معرف العضو واضغط حذف لحذف بياناته من النظام.</p>
              </div>
              <div class="card">
                <h2>خيارات سريعة</h2>
                <form method="POST" action="/dashboard/reset-daily">
                  <input name="key" type="hidden" value="${key}" />
                  <button type="submit">إعادة تهيئة اليومية لكل الأعضاء</button>
                </form>
                <p class="hint">استخدم هذه الأداة إذا أردت تحديث حالة اليومية لجميع الأعضاء.</p>
              </div>
            </div>

            <div class="card">
              <h2>قائمة الأعضاء</h2>
              <table>
                <thead>
                  <tr><th>#</th><th>المعرف</th><th>الرصيد</th><th>آخر يومي</th><th>حذف</th></tr>
                </thead>
                <tbody>
                  ${rows}
                </tbody>
              </table>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  app.get('/', (req, res) => res.redirect('/dashboard'));
  app.get('/login', (req, res) => res.send(renderLoginPage()));
  app.post('/login', (req, res) => {
    const key = getAuthKey(req);
    if (!isAdminKey(key)) {
      return res.send(renderLoginPage('كلمة السر غير صحيحة.'));
    }
    setAuthCookie(res);
    return res.redirect('/dashboard');
  });
  app.get('/dashboard', (req, res) => {
    const key = getAuthKey(req);
    if (!isAdminKey(key)) {
      return res.redirect('/login');
    }
    return res.send(renderDashboardPage(key));
  });
  app.get('/logout', (req, res) => {
    res.setHeader('Set-Cookie', 'zx_admin_dashboard=; Path=/; HttpOnly; Max-Age=0');
    res.redirect('/login');
  });
  app.post('/dashboard/delete', (req, res) => {
    const key = getAuthKey(req);
    if (!isAdminKey(key)) {
      return res.redirect('/login');
    }

    const userId = (req.body.userId || '').trim();
    if (userId && bankStore.deleteUserData(userId)) {
      bankStore.saveBank();
    }
    return res.redirect('/dashboard');
  });

  app.post('/dashboard/update', (req, res) => {
    const key = getAuthKey(req);
    if (!isAdminKey(key)) {
      return res.redirect('/login');
    }

    const userId = (req.body.userId || '').trim();
    const amount = Number(req.body.amount);
    const action = req.body.action;

    if (!userId || !Number.isFinite(amount)) {
      return res.redirect(`/dashboard?key=${encodeURIComponent(key)}`);
    }

    const userData = bankStore.getUserData(userId);
    if (action === 'add') {
      userData.zx += amount;
    } else if (action === 'subtract') {
      userData.zx = Math.max(0, userData.zx - amount);
    } else if (action === 'set') {
      userData.zx = Math.max(0, amount);
    }

    bankStore.saveBank();
    return res.redirect(`/dashboard?key=${encodeURIComponent(key)}`);
  });

  app.post('/dashboard/reset-daily', (req, res) => {
    const key = getAuthKey(req);
    if (!isAdminKey(key)) {
      return res.redirect('/login');
    }
    bankStore.resetDailyForAll();
    bankStore.saveBank();
    return res.redirect(`/dashboard?key=${encodeURIComponent(key)}`);
  });

  app.listen(dashboardPort, () => {
    console.log(`🌐 dashboard running at http://localhost:${dashboardPort}`);
  });
}

module.exports = {
  createDashboardServer,
};
