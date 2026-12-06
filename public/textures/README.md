# 2K / 4K CC0 PBR 贴图替换说明

本目录默认留空时使用程序化生成的 4 通道 PBR 贴图（Albedo + Normal + Roughness + AO），不会产生网络请求错误。

如需接入 Poly Haven / AmbientCG 等 CC0 开源 2K/4K 贴图包：
1. 在本目录下新建槽位子文件夹（支持 `stone`、`roofTeal`、`roseGold`、`gold`、`cobble`、`marble`、`grass`）。
2. 将贴图放入对应文件夹，并在 `manifest.json` 中填写 `overrides`：
   ```json
   {
     "overrides": {
       "stone": {
         "map": "/textures/stone/albedo.jpg",
         "normalMap": "/textures/stone/normal.png",
         "roughnessMap": "/textures/stone/roughness.jpg",
         "aoMap": "/textures/stone/ao.jpg",
         "repeat": [3, 3]
       }
     }
   }
   ```
3. 刷新页面即可热替换对应建筑与地形材质。
