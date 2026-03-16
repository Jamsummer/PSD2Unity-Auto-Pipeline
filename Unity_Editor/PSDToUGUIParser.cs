using UnityEngine;
using UnityEditor;
using UnityEngine.UI;
using System.IO;
using System.Collections.Generic;
using System.Linq;
//文件存放在Editor下
public class PSDToUGUIParser : EditorWindow
{
    [System.Serializable]
    public class PSNode
    {
        public string name;
        public string type;
        public string parentPath;
        public float x;
        public float y;
        public float width;
        public float height;
        public float opacity;
        public int zOrder;
        
        public string textStr;
        public int fontSize;
        public string color;
    }

    [System.Serializable]
    public class PSData
    {
        public float canvasWidth;
        public float canvasHeight;
        public List<PSNode> layers;
    }

    public enum RenderPipelineMode
    {
        UGUI_Canvas,
        SpriteRenderer_2DWorld
    }

    // 编辑器窗口 GUI
    private RenderPipelineMode pipelineMode = RenderPipelineMode.UGUI_Canvas;
    private float pixelsPerUnit = 100f;

    [MenuItem("Tools/TA UI管线/PS 数据生成器 (双管线)")]
    public static void ShowWindow()
    {
        GetWindow<PSDToUGUIParser>("PS UI 生成器").Show();
    }

    private void OnGUI()
    {
        GUILayout.Space(10);
        GUILayout.Label("TA 自动化渲染管线装配", EditorStyles.boldLabel);
        GUILayout.Space(5);

        // 核心功能：管线切换
        pipelineMode = (RenderPipelineMode)EditorGUILayout.EnumPopup("目标渲染体系", pipelineMode);

        if (pipelineMode == RenderPipelineMode.SpriteRenderer_2DWorld)
        {
            GUILayout.Space(5);
            pixelsPerUnit = EditorGUILayout.FloatField("Pixels Per Unit (PPU)", pixelsPerUnit);
            EditorGUILayout.HelpBox("2D 世界模式下，将使用 Sprite Renderer 组件，层级由 Sorting Order 控制。", MessageType.Info);
        }
        else
        {
            EditorGUILayout.HelpBox("UGUI 模式下，将自动创建 Canvas 与 RectTransform 体系。", MessageType.Info);
        }

        GUILayout.Space(20);

        if (GUILayout.Button("选择 JSON 文件并生成", GUILayout.Height(40)))
        {
            string jsonPath = EditorUtility.OpenFilePanel("选择 PS 导出的 JSON 文件", Application.dataPath, "json");
            if (!string.IsNullOrEmpty(jsonPath))
            {
                ParseAndBuild(jsonPath);
            }
        }
    }

    // 解析与装配分发器
    private void ParseAndBuild(string absoluteJsonPath)
    {
        if (!absoluteJsonPath.Replace("\\", "/").Contains(Application.dataPath.Replace("\\", "/")))
        {
            EditorUtility.DisplayDialog("路径错误", "请将文件放在 Assets 目录下！", "明白");
            return;
        }

        string relativeDir = "Assets" + absoluteJsonPath.Substring(Application.dataPath.Length).Replace("\\", "/");
        relativeDir = relativeDir.Substring(0, relativeDir.LastIndexOf('/'));

        string jsonContent = File.ReadAllText(absoluteJsonPath);
        PSData data = JsonUtility.FromJson<PSData>(jsonContent);

        if (data == null || data.layers == null || data.layers.Count == 0) return;

        // 根据选择的管线，进入不同的构建逻辑
        if (pipelineMode == RenderPipelineMode.UGUI_Canvas)
        {
            BuildAsUGUI(data, relativeDir);
        }
        else
        {
            BuildAsSpriteRenderer(data, relativeDir);
        }
    }

    // 管线 1：UGUI 构建逻辑
    private void BuildAsUGUI(PSData data, string relativeDir)
    {
        // 按 Z-Order 升序排列
        data.layers = data.layers.OrderBy(l => l.zOrder).ToList();

        GameObject canvasObj = new GameObject("PS_Canvas_Root");
        Canvas canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        CanvasScaler scaler = canvasObj.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ConstantPixelSize;
        scaler.scaleFactor = 1f;
        scaler.referencePixelsPerUnit = 100f;
        canvasObj.AddComponent<GraphicRaycaster>();

        RectTransform canvasRect = canvasObj.GetComponent<RectTransform>();
        GameObject rootObj = new GameObject("UGUI_Root_" + Path.GetFileNameWithoutExtension(relativeDir));
        RectTransform rootRect = rootObj.AddComponent<RectTransform>();
        rootRect.SetParent(canvasRect, false);
        rootRect.sizeDelta = new Vector2(data.canvasWidth, data.canvasHeight);
        rootRect.anchoredPosition = Vector2.zero;

        Dictionary<string, RectTransform> parentCache = new Dictionary<string, RectTransform>();
        parentCache["Root"] = rootRect;

        foreach (PSNode node in data.layers)
        {
            GameObject go = new GameObject(node.name);
            RectTransform rect = go.AddComponent<RectTransform>();

            string[] pathParts = node.parentPath.Split('/');
            RectTransform currentParent = parentCache["Root"];
            string currentPathStr = "Root";

            for (int i = 1; i < pathParts.Length; i++)
            {
                string part = pathParts[i];
                if (string.IsNullOrEmpty(part)) continue;

                currentPathStr += "/" + part; 
                
                if (!parentCache.ContainsKey(currentPathStr))
                {
                    GameObject virtualParent = new GameObject(part);
                    RectTransform vRect = virtualParent.AddComponent<RectTransform>();
                    vRect.SetParent(currentParent, false); 
                    SetRectToTopLeft(vRect, 0, 0, data.canvasWidth, data.canvasHeight);
                    parentCache[currentPathStr] = vRect;
                }
                currentParent = parentCache[currentPathStr];
            }
            
            rect.SetParent(currentParent, false);
            SetRectToTopLeft(rect, node.x, node.y, node.width, node.height);

            if (node.type == "Image")
            {
                Image img = go.AddComponent<Image>();
                img.raycastTarget = IsInteractive(node.name); 
                img.color = new Color(1, 1, 1, node.opacity / 100f);

                Sprite sp = AssetDatabase.LoadAssetAtPath<Sprite>(relativeDir + "/" + node.name + ".png");
                if (sp != null) img.sprite = sp;
            }
            else if (node.type == "Text")
            {
                Text txt = go.AddComponent<Text>();
                txt.raycastTarget = IsInteractive(node.name);
                txt.text = node.textStr.Replace("\\n", "\n");
                txt.fontSize = node.fontSize;
                txt.alignment = TextAnchor.UpperLeft;
                txt.horizontalOverflow = HorizontalWrapMode.Overflow;
                txt.verticalOverflow = VerticalWrapMode.Overflow;

                if (ColorUtility.TryParseHtmlString("#" + node.color, out Color fontColor))
                {
                    fontColor.a = node.opacity / 100f;
                    txt.color = fontColor;
                }
            }
            else if (node.type == "Empty")
            {
                go.name = "[Locator] " + go.name;
            }
        }

        Selection.activeGameObject = rootObj;
        Debug.Log("✨ UGUI 搭建完毕！");
    }

    // 管线 2：2D World (Sprite Renderer) 构建逻辑
    private void BuildAsSpriteRenderer(PSData data, string relativeDir)
    {
        data.layers = data.layers.OrderBy(l => l.zOrder).ToList();

        GameObject rootObj = new GameObject("2DWorld_Root_" + Path.GetFileNameWithoutExtension(relativeDir));
        rootObj.transform.position = Vector3.zero;

        Dictionary<string, Transform> parentCache = new Dictionary<string, Transform>();
        parentCache["Root"] = rootObj.transform;

        foreach (PSNode node in data.layers)
        {
            GameObject go = new GameObject(node.name);
            
            string[] pathParts = node.parentPath.Split('/');
            Transform currentParent = parentCache["Root"];
            string currentPathStr = "Root";

            for (int i = 1; i < pathParts.Length; i++)
            {
                string part = pathParts[i];
                if (string.IsNullOrEmpty(part)) continue;

                currentPathStr += "/" + part; 
                if (!parentCache.ContainsKey(currentPathStr))
                {
                    GameObject virtualParent = new GameObject(part);
                    virtualParent.transform.SetParent(currentParent, false);
                    virtualParent.transform.localPosition = Vector3.zero;
                    parentCache[currentPathStr] = virtualParent.transform;
                }
                currentParent = parentCache[currentPathStr];
            }
            
            go.transform.SetParent(currentParent, false);

            float centerX_px = node.x + (node.width / 2f);
            float centerY_px = node.y + (node.height / 2f);

            float unityX = centerX_px / pixelsPerUnit;
            float unityY = -centerY_px / pixelsPerUnit;
            
            go.transform.localPosition = new Vector3(unityX, unityY, 0);

            // 装配 2D 组件
            if (node.type == "Image")
            {
                SpriteRenderer sr = go.AddComponent<SpriteRenderer>();
                sr.color = new Color(1, 1, 1, node.opacity / 100f);
                
                sr.sortingOrder = node.zOrder;

                Sprite sp = AssetDatabase.LoadAssetAtPath<Sprite>(relativeDir + "/" + node.name + ".png");
                if (sp != null) sr.sprite = sp;
            }
            else if (node.type == "Text")
            {
                TextMesh tm = go.AddComponent<TextMesh>();
                tm.text = node.textStr.Replace("\\n", "\n");
                tm.characterSize = 0.1f;
                tm.fontSize = node.fontSize;
                tm.anchor = TextAnchor.MiddleCenter;

                if (ColorUtility.TryParseHtmlString("#" + node.color, out Color fontColor))
                {
                    fontColor.a = node.opacity / 100f;
                    tm.color = fontColor;
                }
                go.GetComponent<MeshRenderer>().sortingOrder = node.zOrder;
            }
            else if (node.type == "Empty")
            {
                go.name = "[Locator] " + go.name;
                float locX = node.x / pixelsPerUnit;
                float locY = -node.y / pixelsPerUnit;
                go.transform.localPosition = new Vector3(locX, locY, 0);
            }
        }

        Selection.activeGameObject = rootObj;
        Debug.Log("✨ 2D World (Sprite Renderer) 搭建完毕！\n请检查 Sprite 的 Pixels Per Unit 是否与面板设置 (" + pixelsPerUnit + ") 保持一致。");
    }

    // 辅助工具方法
    private static void SetRectToTopLeft(RectTransform rect, float x, float y, float w, float h)
    {
        rect.anchorMin = new Vector2(0, 1);
        rect.anchorMax = new Vector2(0, 1);
        rect.pivot = new Vector2(0, 1);
        rect.anchoredPosition = new Vector2(x, -y);
        rect.sizeDelta = new Vector2(w, h);
    }

    private static bool IsInteractive(string name)
    {
        string lowerName = name.ToLower();
        return lowerName.Contains("btn") || lowerName.Contains("button") || 
               lowerName.Contains("bg") || lowerName.Contains("raycast");
    }
}