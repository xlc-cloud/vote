// 元素获取
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const loginError = document.getElementById('loginError');
const loginBtn = document.getElementById('loginBtn');
const toRegisterBtn = document.getElementById('toRegisterBtn');
const backLoginBtn = document.getElementById('backLoginBtn');
const regUsername = document.getElementById('regUsername');
const regPassword = document.getElementById('regPassword');
const regRemark = document.getElementById('regRemark');
const regError = document.getElementById('regError');
const regSuccess = document.getElementById('regSuccess');
const registerBtn = document.getElementById('registerBtn');
const toAdminBtn = document.getElementById('toAdminBtn');
const toast = document.getElementById('toast');

// 后端基础地址（根据端口修改，与app.js中的PORT一致）
const BASE_API = ''; // 同服务器部署，直接使用相对路径

// 切换到注册表单
toRegisterBtn.addEventListener('click', () => {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    clearRegTips();
});

// 返回登录表单
backLoginBtn.addEventListener('click', () => {
    registerForm.style.display = 'none';
    loginForm.style.display = 'block';
    clearRegTips();
});

// 清除注册提示
function clearRegTips() {
    regError.style.display = 'none';
    regSuccess.style.display = 'none';
    regUsername.value = '';
    regPassword.value = '';
    regRemark.value = '';
}

// 显示提示框
function showToast(text) {
    toast.textContent = text;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// 注册提交（对接后端API）
registerBtn.addEventListener('click', async () => {
    const username = regUsername.value.trim();
    const password = regPassword.value.trim();
    const remark = regRemark.value.trim();

    // 验证输入
    if (!username || !password || !remark) {
        regError.textContent = '请填写完整信息！';
        regError.style.display = 'block';
        regSuccess.style.display = 'none';
        return;
    }

    try {
        const response = await fetch(`${BASE_API}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, remark })
        });

        const result = await response.json();
        if (result.code === 200) {
            regSuccess.textContent = result.msg;
            regSuccess.style.display = 'block';
            regError.style.display = 'none';
            clearRegTips();
            setTimeout(() => {
                registerForm.style.display = 'none';
                loginForm.style.display = 'block';
            }, 2000);
        } else {
            regError.textContent = result.msg;
            regError.style.display = 'block';
            regSuccess.style.display = 'none';
        }
    } catch (err) {
        console.error('注册请求异常：', err);
        regError.textContent = '网络异常，注册失败！';
        regError.style.display = 'block';
    }
});

// 用户登录（对接后端API）
loginBtn.addEventListener('click', async () => {
    const username = loginUsername.value.trim();
    const password = loginPassword.value.trim();

    if (!username || !password) {
        loginError.textContent = '请填写账号和密码！';
        loginError.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`${BASE_API}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();
        if (result.code === 200) {
            // 保存当前登录用户（仅用于前端渲染，核心数据存储在后端）
            localStorage.setItem('currentUser', JSON.stringify(result.data));
            // 跳转到投票页面
            window.location.href = './vote.html';
        } else {
            loginError.textContent = result.msg;
            loginError.style.display = 'block';
        }
    } catch (err) {
        console.error('登录请求异常：', err);
        loginError.textContent = '网络异常，登录失败！';
        loginError.style.display = 'block';
    }
});

// 管理员入口（对接后端API）
toAdminBtn.addEventListener('click', async () => {
    const adminUser = prompt('请输入管理员账号：');
    const adminPwd = prompt('请输入管理员密码：');

    if (!adminUser || !adminPwd) {
        return showToast('请填写完整管理员账号密码！');
    }

    try {
        const response = await fetch(`${BASE_API}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminUser, adminPwd })
        });

        const result = await response.json();
        if (result.code === 200) {
            window.location.href = './admin/admin.html';
        } else {
            showToast(result.msg);
        }
    } catch (err) {
        console.error('管理员登录请求异常：', err);
        showToast('网络异常，管理员登录失败！');
    }
});

// 回车登录
loginUsername.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loginBtn.click();
});
loginPassword.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loginBtn.click();
});

// 回车注册
regUsername.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') registerBtn.click();
});
regPassword.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') registerBtn.click();
});
regRemark.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') registerBtn.click();
});