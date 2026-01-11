// 检查登录状态（优先兜底，避免未登录直接空白）
let currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser) {
    window.location.href = './index.html';
}

// 元素获取（统一封装，方便重新获取）
let userInfo, logoutBtn, remainingVotes, voteContainer, toast;
// 候选人相关元素（需动态获取，避免引用失效）
function getCandidateElements() {
    return {
        candidates: document.querySelectorAll('.candidate'),
        voteNums: document.querySelectorAll('.vote-num')
    };
}

// 后端基础地址
const BASE_API = '';

// 初始化页面元素（确保元素加载完成后再获取）
function initElements() {
    userInfo = document.getElementById('userInfo');
    logoutBtn = document.getElementById('logoutBtn');
    remainingVotes = document.getElementById('remainingVotes');
    voteContainer = document.getElementById('voteContainer');
    toast = document.getElementById('toast');

    // 兜底：若核心元素不存在，提示错误并阻止后续执行
    if (!userInfo || !remainingVotes || !voteContainer || !toast) {
        document.body.innerHTML = '<div style="text-align: center; margin-top: 50px;">页面加载失败，请刷新重试！</div>';
        console.error('核心DOM元素获取失败，页面无法正常渲染');
        return false;
    }
    return true;
}

// 显示提示
function showToast(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// 新增：获取用户最新信息（从后端接口，实时同步数据）
async function fetchUserLatestInfo() {
    if (!currentUser) return false;
    try {
        const response = await fetch(`${BASE_API}/api/user/info`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: currentUser.username })
        });
        const result = await response.json();
        if (result.code === 200) {
            // 同步更新本地 currentUser 和 localStorage
            currentUser.remainingVotes = result.data.remaining_votes;
            currentUser.votedId = result.data.voted_id;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            return true;
        } else {
            showToast(`获取用户最新信息失败：${result.msg}`);
            return false;
        }
    } catch (err) {
        console.error('获取用户最新信息异常：', err);
        showToast('网络异常，无法同步用户最新状态！');
        return false;
    }
}

// 加载候选人票数（封装为独立函数，支持重复调用，带兜底处理）
async function loadCandidateVotes() {
    try {
        const response = await fetch(`${BASE_API}/api/candidate-votes`);
        const result = await response.json();
        if (result.code === 200) {
            const { voteNums } = getCandidateElements();
            const candidateVotes = result.data;

            // 兜底：票数数据与页面元素不匹配时，提示异常
            if (candidateVotes.length !== voteNums.length) {
                showToast('票数数据与候选人不匹配，请刷新页面！');
                console.error('候选人票数数据长度与页面元素长度不一致');
                return false;
            }

            // 更新页面票数
            candidateVotes.forEach((c, index) => {
                if (voteNums[index]) {
                    voteNums[index].textContent = c.votes;
                }
            });
            return true;
        } else {
            showToast(`加载票数失败：${result.msg || '未知错误'}`);
            return false;
        }
    } catch (err) {
        console.error('加载候选人票数异常：', err);
        showToast('网络异常，加载票数失败！');
        // 兜底：即使加载失败，也不让页面空白，保留原有结构
        return false;
    }
}

// 更新用户投票状态（封装为独立函数，确保页面渲染正确）
function updateUserVoteStatus() {
    if (!currentUser) return;
    const { candidates } = getCandidateElements();

    // 更新剩余票数显示（使用同步后的最新数据）
    remainingVotes.textContent = currentUser.remainingVotes || 0;

    // 关键：投票权限判断（同时校验 remainingVotes > 0 和 votedId === 0）
    const hasVotePermission = (currentUser.remainingVotes || 0) > 0 && (currentUser.votedId || 0) === 0;
    if (hasVotePermission) {
        voteContainer.classList.add('show');
        // 启用候选人点击
        candidates.forEach(c => {
            if (c) {
                c.style.cursor = 'pointer';
                c.classList.remove('voted');
            }
        });
    } else {
        voteContainer.classList.add('show'); // 关键修复：即使无权限，也不隐藏容器，避免页面空白
        // 禁用候选人点击，标记已投票候选人
        candidates.forEach(c => {
            if (c) {
                c.style.cursor = 'not-allowed';
                const candidateId = parseInt(c.dataset.id);
                if (candidateId === (currentUser.votedId || 0)) {
                    c.classList.add('voted');
                }
            }
        });
    }
}

// 初始化页面（按正确顺序执行：获取元素→同步最新数据→显示用户信息→更新状态→加载票数）
async function initPage() {
    // 步骤1：初始化DOM元素，失败则终止
    const elementsReady = initElements();
    if (!elementsReady) return;

    // 步骤2：新增：获取后端最新用户信息，同步本地缓存
    await fetchUserLatestInfo();

    // 步骤3：显示用户信息（兜底：避免remark为空导致空白）
    userInfo.textContent = `当前登录：${currentUser.remark || '未知用户'}`;

    // 步骤4：更新用户投票状态（先渲染基础状态，避免空白）
    updateUserVoteStatus();

    // 步骤5：加载候选人票数（异步加载，不阻塞页面基础渲染）
    await loadCandidateVotes();
}

// 候选人投票逻辑（修复：异步顺序调整，先更新后端再更新本地，确保数据一致）
async function handleCandidateVote(candidateId) {
    // 前置校验：避免重复投票
    if (!currentUser || (currentUser.remainingVotes || 0) <= 0 || (currentUser.votedId || 0) !== 0) {
        showToast('你已无投票机会！');
        return;
    }

    try {
        // 步骤1：先调用后端投票接口，确保数据持久化成功
        const response = await fetch(`${BASE_API}/api/user/vote`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: currentUser.username,
                candidateId
            })
        });

        const result = await response.json();
        if (result.code === 200) {
            // 步骤2：后端投票成功后，再更新本地用户状态（确保数据一致）
            currentUser.remainingVotes = 0;
            currentUser.votedId = candidateId;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));

            // 步骤3：重新加载票数（确保获取最新的服务器数据）
            const votesLoaded = await loadCandidateVotes();

            // 步骤4：更新页面投票状态（即使票数加载失败，也更新本地状态，避免空白）
            updateUserVoteStatus();

            // 步骤5：显示成功提示
            showToast(result.msg);
        } else {
            showToast(result.msg || '投票失败！');
        }
    } catch (err) {
        console.error('投票异常：', err);
        showToast('网络异常，投票失败！');
    }
}

// 绑定事件（确保元素加载完成后绑定，避免失效）
function bindEvents() {
    // 退出登录事件
    logoutBtn?.addEventListener('click', () => {
        localStorage.removeItem('currentUser');
        window.location.href = './index.html';
    });

    // 候选人投票事件（动态绑定，支持重新获取元素）
    const { candidates } = getCandidateElements();
    candidates.forEach(candidate => {
        candidate?.addEventListener('click', () => {
            const candidateId = parseInt(candidate.dataset.id);
            if (!isNaN(candidateId)) {
                handleCandidateVote(candidateId);
            } else {
                showToast('候选人ID无效，无法投票！');
            }
        });
    });
}

// 页面入口：先初始化页面，再绑定事件（确保渲染完成后绑定，避免异常）
window.onload = async function() {
    await initPage();
    bindEvents();
};