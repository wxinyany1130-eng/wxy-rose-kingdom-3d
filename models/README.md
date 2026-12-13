# 3D 角色模型槽位说明 (GLB / VRM)

本目录用于接入高精度开源或自定义 3D 角色模型（VRoid Studio `.vrm`、Blender `.glb`、Mixamo 骨骼动画 `.glb`）。

## 方式一：配置文件永久挂载
1. 将模型文件放入本目录，例如：
   - `public/models/queen.vrm`
   - `public/models/dandan.vrm`
   - `public/models/wenxing.glb`
2. 编辑 `characters.json`，将对应角色的 `"url"` 设为 `"/models/queen.vrm"` 等。
3. 刷新页面后，`ModelLoader` 会自动加载模型、按 `targetHeight` 缩放比例、开启阴影，并绑定自动眨眼与内置骨骼动画或 VRM 表情。

## 方式二：界面实时预览测试
无需修改代码，直接在右侧控制面板 **「3D 角色模型槽位 (GLB / VRM)」** 选择角色并点击 **「导入」**，即可从本地选择 `.glb` / `.gltf` / `.vrm` 文件实时替换查看。
