---
title: 凭证来源必须与执行身份一致
kind: note
order: 10
---

# 凭证来源必须与执行身份一致

执行进程取得凭证时，需要按明确的来源优先级选择身份；外部凭证不可用时，是否允许改用本地登录态必须由调用政策规定。

## 配套实验

实验说明与验证目标位于 `lab/oauth/credential-injection/README.md`。
