// 引入所需依赖
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

// 初始化Express应用
const app = express();
const PORT = 5001; // 投票系统专属端口（避免与原有项目冲突）

// 中间件配置
app.use(cors()); // 允许跨域请求（适配前后端同服务器部署）
app.use(express.json()); // 解析JSON格式请求体
app.use(express.urlencoded({ extended: true })); // 解析表单格式请求体
app.use(express.static(path.join(__dirname))); // 托管前端静态文件（让前端可直接访问）

// ---------------------- 数据库配置（持久化存储核心） ----------------------
const DB_FILE = path.join(__dirname, 'nczx_vote.db'); // 数据库文件（存储在nczx文件夹下，自动生成）

// 初始化数据库连接（修正核心：SQLite 兼容建表语句，无非法符号/不支持注释）
function initDatabase() {
  const db = new sqlite3.Database(DB_FILE, (err) => {
    if (err) {
      console.error('数据库连接失败：', err.message);
    } else {
      console.log('数据库连接成功，文件路径：', DB_FILE);
      // 1. 创建待审核用户表（SQLite 兼容语法，无非法字符）
      db.run(`
        CREATE TABLE IF NOT EXISTS pending_users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          remark TEXT NOT NULL,
          create_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          console.error('创建待审核用户表失败：', err.message);
        } else {
          console.log('待审核用户表创建成功（或已存在）');
        }
      });

      // 2. 创建已审核用户表（包含投票次数、投票状态，修复语法错误核心）
      db.run(`
        CREATE TABLE IF NOT EXISTS approved_users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          remark TEXT NOT NULL,
          remaining_votes INTEGER DEFAULT 1,
          voted_id INTEGER DEFAULT 0,
          audit_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          console.error('创建已审核用户表失败：', err.message);
        } else {
          console.log('已审核用户表创建成功（或已存在）');
        }
      });

      // 3. 创建候选人票数表（SQLite 兼容语法）
      db.run(`
        CREATE TABLE IF NOT EXISTS candidate_votes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          votes INTEGER DEFAULT 0
        )
      `, (err) => {
        if (err) {
          console.error('创建候选人票数表失败：', err.message);
        } else {
          console.log('候选人票数表创建成功（或已存在）');
          // 初始化候选人数据（仅表创建成功且无数据时执行）
          db.get(`SELECT COUNT(*) AS count FROM candidate_votes`, (err, row) => {
            if (err) return console.error('查询候选人数量失败：', err.message);
            if (row.count === 0) {
              const candidates = [
                ['周心玉'], ['郑如雪'], ['李楚煊'],
                ['施煜航'], ['张浩杰'], ['黄佳丰']
              ];
              candidates.forEach(candidate => {
                db.run(`INSERT INTO candidate_votes (name, votes) VALUES (?, 0)`, candidate, (err) => {
                  if (err) console.error('初始化候选人数据失败：', err.message);
                });
              });
              console.log('候选人数据初始化完成（表为空时执行）');
            }
          });
        }
      });
    }
  });
  return db;
}

// 初始化数据库并获取连接实例
const db = initDatabase();

// ---------------------- 管理员配置（固定账号，可修改） ----------------------
const ADMIN_CONFIG = {
  username: 'admin',
  password: 'Admin@123456' // 强密码，建议后续修改
};

// ---------------------- 前端所需API接口（所有数据持久化操作） ----------------------

// 1. 用户注册接口（存入待审核用户表）
app.post('/api/register', (req, res) => {
  try {
    const { username, password, remark } = req.body;
    if (!username || !password || !remark) {
      return res.status(400).json({ code: 400, msg: '请填写完整信息！' });
    }

    // 插入待审核用户表
    db.run(`
      INSERT INTO pending_users (username, password, remark)
      VALUES (?, ?, ?)
    `, [username.trim(), password.trim(), remark.trim()], (err) => {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ code: 400, msg: '该账号已存在，请更换账号！' });
        }
        console.error('提交注册失败：', err.message);
        return res.status(500).json({ code: 500, msg: '服务器内部错误，注册失败！' });
      }
      res.status(200).json({ code: 200, msg: '注册提交成功，请等待管理员审核！' });
    });
  } catch (err) {
    console.error('注册接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误，注册失败！' });
  }
});

// 2. 用户登录接口（验证已审核用户）
app.post('/api/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ code: 400, msg: '请填写账号和密码！' });
    }

    // 查询已审核用户表
    db.get(`
      SELECT * FROM approved_users
      WHERE username = ? AND password = ?
    `, [username.trim(), password.trim()], (err, row) => {
      if (err) {
        console.error('登录查询失败：', err.message);
        return res.status(500).json({ code: 500, msg: '服务器内部错误，登录失败！' });
      }
      if (row) {
        // 返回用户信息（用于前端渲染）
        res.status(200).json({
          code: 200,
          msg: '登录成功！',
          data: {
            username: row.username,
            remark: row.remark,
            remainingVotes: row.remaining_votes,
            votedId: row.voted_id
          }
        });
      } else {
        res.status(400).json({ code: 400, msg: '账号或密码错误，或账号未审核通过！' });
      }
    });
  } catch (err) {
    console.error('登录接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误，登录失败！' });
  }
});

// 3. 管理员登录验证接口
app.post('/api/admin/login', (req, res) => {
  try {
    const { adminUser, adminPwd } = req.body;
    if (adminUser === ADMIN_CONFIG.username && adminPwd === ADMIN_CONFIG.password) {
      res.status(200).json({ code: 200, msg: '管理员登录成功！' });
    } else {
      res.status(400).json({ code: 400, msg: '管理员账号或密码错误！' });
    }
  } catch (err) {
    console.error('管理员登录接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误，登录失败！' });
  }
});

// 4. 获取待审核用户列表（管理员后台）
app.get('/api/admin/pending-users', (req, res) => {
  try {
    db.all(`
      SELECT * FROM pending_users ORDER BY create_time DESC
    `, (err, rows) => {
      if (err) {
        console.error('查询待审核用户失败：', err.message);
        return res.status(500).json({ code: 500, msg: '查询待审核用户失败！' });
      }
      res.status(200).json({ code: 200, data: rows });
    });
  } catch (err) {
    console.error('待审核用户列表接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 5. 管理员同意用户注册（从待审核迁移到已审核）
app.post('/api/admin/approve-user', (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ code: 400, msg: '用户账号不能为空！' });
    }

    // 1. 查询待审核用户信息
    db.get(`SELECT * FROM pending_users WHERE username = ?`, [username], (err, user) => {
      if (err) {
        console.error('查询待审核用户失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      if (!user) {
        return res.status(400).json({ code: 400, msg: '该用户不存在！' });
      }

      // 2. 插入已审核用户表
      db.run(`
        INSERT INTO approved_users (username, password, remark)
        VALUES (?, ?, ?)
      `, [user.username, user.password, user.remark], (err) => {
        if (err) {
          console.error('迁移已审核用户失败：', err.message);
          return res.status(500).json({ code: 500, msg: '操作失败！' });
        }

        // 3. 删除待审核用户表中的记录
        db.run(`DELETE FROM pending_users WHERE username = ?`, [username], (err) => {
          if (err) console.error('删除待审核用户失败：', err.message);
        });

        res.status(200).json({ code: 200, msg: '用户审核通过！' });
      });
    });
  } catch (err) {
    console.error('同意注册接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 6. 管理员拒绝用户注册（删除待审核记录）
app.post('/api/admin/reject-user', (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ code: 400, msg: '用户账号不能为空！' });
    }

    db.run(`DELETE FROM pending_users WHERE username = ?`, [username], (err) => {
      if (err) {
        console.error('拒绝用户注册失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      res.status(200).json({ code: 200, msg: '已拒绝该用户注册！' });
    });
  } catch (err) {
    console.error('拒绝注册接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 7. 获取已审核用户列表（管理员后台）
app.get('/api/admin/approved-users', (req, res) => {
  try {
    db.all(`
      SELECT * FROM approved_users ORDER BY audit_time DESC
    `, (err, rows) => {
      if (err) {
        console.error('查询已审核用户失败：', err.message);
        return res.status(500).json({ code: 500, msg: '查询已审核用户失败！' });
      }
      res.status(200).json({ code: 200, data: rows });
    });
  } catch (err) {
    console.error('已审核用户列表接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 8. 管理员重置用户密码（重置为8个0）
app.post('/api/admin/reset-pwd', (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ code: 400, msg: '用户账号不能为空！' });
    }

    db.run(`
      UPDATE approved_users SET password = ? WHERE username = ?
    `, ['00000000', username], (err) => {
      if (err) {
        console.error('重置用户密码失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      res.status(200).json({ code: 200, msg: '密码已重置为8个0！' });
    });
  } catch (err) {
    console.error('重置密码接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 9. 管理员删除已审核用户
app.post('/api/admin/delete-user', (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ code: 400, msg: '用户账号不能为空！' });
    }

    db.run(`DELETE FROM approved_users WHERE username = ?`, [username], (err) => {
      if (err) {
        console.error('删除用户失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      res.status(200).json({ code: 200, msg: '用户已删除！' });
    });
  } catch (err) {
    console.error('删除用户接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 10. 管理员修改用户剩余投票次数
app.post('/api/admin/update-user-votes', (req, res) => {
  try {
    const { username, num } = req.body;
    if (!username || isNaN(num) || num < 0) {
      return res.status(400).json({ code: 400, msg: '请输入有效的投票次数！' });
    }

    // 核心修复：更新 remaining_votes 的同时，重置 voted_id 为 0（解除已投票标记）
    db.run(`
      UPDATE approved_users SET remaining_votes = ?, voted_id = 0 WHERE username = ?
    `, [num, username], (err) => {
      if (err) {
        console.error('修改用户投票次数失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      res.status(200).json({ code: 200, msg: '投票次数修改成功！已重置用户投票状态为「未投票」' });
    });
  } catch (err) {
    console.error('修改投票次数接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 11. 获取候选人票数列表（用户端+管理员端）
app.get('/api/candidate-votes', (req, res) => {
  try {
    db.all(`
      SELECT * FROM candidate_votes ORDER BY id ASC
    `, (err, rows) => {
      if (err) {
        console.error('查询候选人票数失败：', err.message);
        return res.status(500).json({ code: 500, msg: '查询候选人票数失败！' });
      }
      res.status(200).json({ code: 200, data: rows });
    });
  } catch (err) {
    console.error('候选人票数列表接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 12. 管理员修改候选人票数
app.post('/api/admin/update-candidate-votes', (req, res) => {
  try {
    const { id, num } = req.body;
    if (!id || isNaN(num) || num < 0) {
      return res.status(400).json({ code: 400, msg: '请输入有效的票数！' });
    }

    db.run(`
      UPDATE candidate_votes SET votes = ? WHERE id = ?
    `, [num, id], (err) => {
      if (err) {
        console.error('修改候选人票数失败：', err.message);
        return res.status(500).json({ code: 500, msg: '操作失败！' });
      }
      res.status(200).json({ code: 200, msg: '票数修改成功！' });
    });
  } catch (err) {
    console.error('修改候选人票数接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 新增：13. 获取用户最新信息接口（前端同步数据用）
app.post('/api/user/info', (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ code: 400, msg: '用户账号不能为空！' });
    }

    // 查询已审核用户表的最新数据
    db.get(`
      SELECT remaining_votes, voted_id, remark FROM approved_users
      WHERE username = ?
    `, [username.trim()], (err, row) => {
      if (err) {
        console.error('查询用户最新信息失败：', err.message);
        return res.status(500).json({ code: 500, msg: '服务器内部错误！' });
      }
      if (row) {
        res.status(200).json({
          code: 200,
          data: {
            remaining_votes: row.remaining_votes,
            voted_id: row.voted_id,
            remark: row.remark
          }
        });
      } else {
        res.status(400).json({ code: 400, msg: '该用户不存在或未审核通过！' });
      }
    });
  } catch (err) {
    console.error('用户信息接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误！' });
  }
});

// 14. 用户投票接口（更新候选人票数+用户投票状态）
app.post('/api/user/vote', (req, res) => {
  try {
    const { username, candidateId } = req.body;
    if (!username || !candidateId) {
      return res.status(400).json({ code: 400, msg: '投票参数异常！' });
    }

    // 1. 先查询用户是否有投票权限
    db.get(`
      SELECT * FROM approved_users WHERE username = ?
    `, [username], (err, user) => {
      if (err) {
        console.error('查询用户投票权限失败：', err.message);
        return res.status(500).json({ code: 500, msg: '投票失败！' });
      }
      // 核心校验：同时判断 remaining_votes > 0 和 voted_id === 0
      if (!user || user.remaining_votes <= 0 || user.voted_id !== 0) {
        return res.status(400).json({ code: 400, msg: '你已无投票机会！' });
      }

      // 2. 更新候选人票数
      db.run(`
        UPDATE candidate_votes SET votes = votes + 1 WHERE id = ?
      `, [candidateId], (err) => {
        if (err) {
          console.error('更新候选人票数失败：', err.message);
          return res.status(500).json({ code: 500, msg: '投票失败！' });
        }

        // 3. 更新用户投票状态（剩余票数减1，记录已投票候选人ID）
        db.run(`
          UPDATE approved_users SET remaining_votes = 0, voted_id = ? WHERE username = ?
        `, [candidateId, username], (err) => {
          if (err) console.error('更新用户投票状态失败：', err.message);
        });

        res.status(200).json({ code: 200, msg: '投票成功！感谢你的参与' });
      });
    });
  } catch (err) {
    console.error('用户投票接口异常：', err.message);
    res.status(500).json({ code: 500, msg: '服务器内部错误，投票失败！' });
  }
});

// ---------------------- 启动后端服务 ----------------------
app.listen(PORT, '0.0.0.0', () => {
  console.log(`投票系统后端服务启动成功！监听端口 ${PORT}`);
  console.log(`前端访问地址：http://47.108.219.121:${PORT}`);
  console.log(`数据库文件：${DB_FILE}`);
});