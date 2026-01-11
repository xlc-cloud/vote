// 元素获取
const adminTabs = document.querySelectorAll('.admin-tab');
const pendingPanel = document.getElementById('pendingPanel');
const approvedPanel = document.getElementById('approvedPanel');
const votesPanel = document.getElementById('votesPanel');
const pendingTableBody = document.getElementById('pendingTableBody');
const approvedTableBody = document.getElementById('approvedTableBody');
const votesTableBody = document.getElementById('votesTableBody');
const toast = document.getElementById('toast');

// 后端基础地址（修正：使用根路径，避免相对路径层级问题）
const BASE_API = ''; // 适配 http://47.108.219.121:5001 根路径接口

// 显示提示
function showToast(text) {
    toast.textContent = text;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2000);
}

// 切换标签页
adminTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        // 移除所有激活状态
        adminTabs.forEach(t => t.classList.remove('active'));
        // 隐藏所有面板
        pendingPanel.style.display = 'none';
        approvedPanel.style.display = 'none';
        votesPanel.style.display = 'none';
        // 激活当前标签
        tab.classList.add('active');
        // 显示对应面板并加载数据
        const tabName = tab.dataset.tab;
        if (tabName === 'pending') {
            pendingPanel.style.display = 'block';
            renderPendingUsers();
        } else if (tabName === 'approved') {
            approvedPanel.style.display = 'block';
            renderApprovedUsers();
        } else if (tabName === 'votes') {
            votesPanel.style.display = 'block';
            renderCandidateVotes();
        }
    });
});

// 1. 渲染待审核用户（对接后端API）
async function renderPendingUsers() {
    try {
        const response = await fetch(`${BASE_API}/api/admin/pending-users`);
        const result = await response.json();
        if (result.code !== 200) {
            return showToast(result.msg || '查询待审核用户失败！');
        }

        pendingTableBody.innerHTML = '';
        const pendingUsers = result.data;
        if (pendingUsers.length === 0) {
            pendingTableBody.innerHTML = '<tr><td colspan="5">暂无待审核用户</td></tr>';
            return;
        }

        pendingUsers.forEach(user => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${user.username}</td>
                <td>${user.password}</td>
                <td>${user.remark}</td>
                <td>${user.create_time}</td>
                <td class="admin-operation">
                    <button class="btn approve-btn" data-username="${user.username}">同意</button>
                    <button class="btn danger reject-btn" data-username="${user.username}">拒绝</button>
                </td>
            `;
            pendingTableBody.appendChild(tr);
        });

        // 绑定同意/拒绝事件
        bindPendingEvents();
    } catch (err) {
        console.error('渲染待审核用户异常：', err);
        showToast('网络异常，查询失败！');
    }
}

// 绑定待审核用户操作事件
function bindPendingEvents() {
    // 同意按钮
    document.querySelectorAll('.approve-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const username = btn.dataset.username;
            try {
                const response = await fetch(`${BASE_API}/api/admin/approve-user`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                    renderPendingUsers();
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('同意用户异常：', err);
                showToast('操作失败！');
            }
        });
    });

    // 拒绝按钮
    document.querySelectorAll('.reject-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const username = btn.dataset.username;
            if (!confirm('确定要拒绝该用户吗？')) return;

            try {
                const response = await fetch(`${BASE_API}/api/admin/reject-user`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                    renderPendingUsers();
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('拒绝用户异常：', err);
                showToast('操作失败！');
            }
        });
    });
}

// 2. 渲染已审核用户（对接后端API）
async function renderApprovedUsers() {
    try {
        const response = await fetch(`${BASE_API}/api/admin/approved-users`);
        const result = await response.json();
        if (result.code !== 200) {
            return showToast(result.msg || '查询已审核用户失败！');
        }

        approvedTableBody.innerHTML = '';
        const approvedUsers = result.data;
        if (approvedUsers.length === 0) {
            approvedTableBody.innerHTML = '<tr><td colspan="5">暂无已审核用户</td></tr>';
            return;
        }

        approvedUsers.forEach(user => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${user.username}</td>
                <td>${user.password}</td>
                <td>${user.remark}</td>
                <td>
                    <input type="number" class="vote-num-input" data-username="${user.username}" value="${user.remaining_votes}" min="0">
                </td>
                <td class="admin-operation">
                    <button class="btn reset-pwd-btn" data-username="${user.username}">重置密码</button>
                    <button class="btn danger delete-user-btn" data-username="${user.username}">删除用户</button>
                    <button class="btn save-votes-btn" data-username="${user.username}">保存票数</button>
                </td>
            `;
            approvedTableBody.appendChild(tr);
        });

        // 绑定已审核用户操作事件
        bindApprovedEvents();
    } catch (err) {
        console.error('渲染已审核用户异常：', err);
        showToast('网络异常，查询失败！');
    }
}

// 绑定已审核用户操作事件
function bindApprovedEvents() {
    // 重置密码
    document.querySelectorAll('.reset-pwd-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const username = btn.dataset.username;
            try {
                const response = await fetch(`${BASE_API}/api/admin/reset-pwd`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                    renderApprovedUsers();
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('重置密码异常：', err);
                showToast('操作失败！');
            }
        });
    });

    // 删除用户
    document.querySelectorAll('.delete-user-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const username = btn.dataset.username;
            if (!confirm('确定要删除该用户吗？删除后将无法恢复！')) return;

            try {
                const response = await fetch(`${BASE_API}/api/admin/delete-user`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                    renderApprovedUsers();
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('删除用户异常：', err);
                showToast('操作失败！');
            }
        });
    });

    // 保存用户投票次数
    document.querySelectorAll('.save-votes-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const username = btn.dataset.username;
            const input = document.querySelector(`.vote-num-input[data-username="${username}"]`);
            const num = parseInt(input.value);

            if (isNaN(num) || num < 0) {
                return showToast('请输入有效的票数！');
            }

            try {
                const response = await fetch(`${BASE_API}/api/admin/update-user-votes`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, num })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('保存用户票数异常：', err);
                showToast('操作失败！');
            }
        });
    });
}

// 3. 渲染候选人票数（对接后端API）
async function renderCandidateVotes() {
    try {
        const response = await fetch(`${BASE_API}/api/candidate-votes`);
        const result = await response.json();
        if (result.code !== 200) {
            return showToast(result.msg || '查询候选人票数失败！');
        }

        votesTableBody.innerHTML = '';
        const candidateVotes = result.data;
        candidateVotes.forEach(c => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${c.id}</td>
                <td>${c.name}</td>
                <td>${c.votes}</td>
                <td>
                    <input type="number" class="vote-num-input" data-id="${c.id}" value="${c.votes}" min="0">
                </td>
                <td class="admin-operation">
                    <button class="btn save-candidate-votes-btn" data-id="${c.id}">保存</button>
                </td>
            `;
            votesTableBody.appendChild(tr);
        });

        // 绑定候选人票数操作事件
        bindCandidateVotesEvents();
    } catch (err) {
        console.error('渲染候选人票数异常：', err);
        showToast('网络异常，查询失败！');
    }
}

// 绑定候选人票数操作事件
function bindCandidateVotesEvents() {
    document.querySelectorAll('.save-candidate-votes-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = parseInt(btn.dataset.id);
            const input = document.querySelector(`.vote-num-input[data-id="${id}"]`);
            const num = parseInt(input.value);

            if (isNaN(num) || num < 0) {
                return showToast('请输入有效的票数！');
            }

            try {
                const response = await fetch(`${BASE_API}/api/admin/update-candidate-votes`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id, num })
                });
                const result = await response.json();
                if (result.code === 200) {
                    showToast(result.msg);
                    renderCandidateVotes();
                } else {
                    showToast(result.msg);
                }
            } catch (err) {
                console.error('保存候选人票数异常：', err);
                showToast('操作失败！');
            }
        });
    });
}

// 页面加载完成后自动初始化（修正：确保触发渲染逻辑，解决空白问题）
window.onload = function() {
    if (adminTabs.length > 0) {
        adminTabs[0].classList.add('active');
        pendingPanel.style.display = 'block';
        renderPendingUsers();
    }
};