# 轻量贪吃蛇

一个单页面贪吃蛇小游戏，包含基础版和加强版两种模式。

## 玩法

- 使用方向键或 WASD 控制移动。
- 基础版：吃食物升级、加速，撞墙或撞到自己结束。
- 加强版：升级后会生成地雷和排雷工具。
- 吃到排雷工具后，碰到地雷会消耗 1 个工具、清除地雷，并等级 +5。

## 本地运行

直接打开 `index.html`，或在项目目录启动一个静态服务：

```bash
python3 -m http.server 4174
```

然后访问 `http://localhost:4174/`。

## 在线游玩

代码发布到 GitHub 后，可以通过 GitHub Pages 访问：

https://cnwangyq-blip.github.io/snake-game/

如果页面还打不开，稍等 1-2 分钟，等待 GitHub Actions 完成发布。

## 版本

当前版本：`1.0.0`
