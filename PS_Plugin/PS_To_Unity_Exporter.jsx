#target photoshop

app.bringToFront();

var GLOBAL_DOC = null;
var GLOBAL_SELECTED_LAYERS = []; 
var GLOBAL_SETTINGS = {};

main();

function main() {
    if (app.documents.length === 0) { alert("请先打开一个文档！"); return; }
    GLOBAL_DOC = app.activeDocument;
    GLOBAL_SELECTED_LAYERS = getSelectedLayersInfo();
    
    if (GLOBAL_SELECTED_LAYERS.length === 0) { 
        alert("请先在图层面板中选择要处理的图层或文件夹！"); 
        return; 
    }
    showUI();
}

function showUI() {
    var win = new Window("dialog", "TA UI管线: 智能处理与 Unity 导出");
    win.alignChildren = "fill";

    var pnlRename = win.add("panel", undefined, "模块 A: 批量重命名");
    pnlRename.alignChildren = "left";
    var grpTarget = pnlRename.add("group");
    grpTarget.add("statictext", undefined, "作用对象:");
    var chkRenameLayers = grpTarget.add("checkbox", undefined, "普通图层"); chkRenameLayers.value = true;
    var chkRenameGroups = grpTarget.add("checkbox", undefined, "组(文件夹)"); chkRenameGroups.value = false;

    var grpTrim = pnlRename.add("group");
    grpTrim.add("statictext", undefined, "删开头:");
    var txtTrimStart = grpTrim.add("edittext", undefined, "0"); txtTrimStart.characters = 3;
    grpTrim.add("statictext", undefined, "删结尾:");
    var txtTrimEnd = grpTrim.add("edittext", undefined, "0"); txtTrimEnd.characters = 3;

    var grpAdd = pnlRename.add("group");
    grpAdd.add("statictext", undefined, "前缀:");
    var txtPrefix = grpAdd.add("edittext", undefined, ""); txtPrefix.characters = 6;
    grpAdd.add("statictext", undefined, "后缀:");
    var txtSuffix = grpAdd.add("edittext", undefined, ""); txtSuffix.characters = 6;

    var chkNumber = pnlRename.add("checkbox", undefined, "添加数字序列"); chkNumber.value = false;
    var btnRename = pnlRename.add("button", undefined, "执行重命名");

    var pnlExport = win.add("panel", undefined, "模块 B: 导出到 Unity");
    pnlExport.alignChildren = "left";
    var chkTextAsData = pnlExport.add("checkbox", undefined, "智能识别文本层 (不切图)"); chkTextAsData.value = true;
    var chkMergeGroups = pnlExport.add("checkbox", undefined, "【合并导出】将选中的组合并为单张图"); chkMergeGroups.value = false;
    
    var btnExport = pnlExport.add("button", undefined, "极速导出 PNG + JSON 数据");
    var btnClose = win.add("button", undefined, "关闭");

    btnRename.onClick = function() {
        if (!chkRenameLayers.value && !chkRenameGroups.value) { alert("请至少勾选一种命名对象！"); return; }
        GLOBAL_SETTINGS = {
            renameLayers: chkRenameLayers.value, renameGroups: chkRenameGroups.value,
            trimStart: parseInt(txtTrimStart.text) || 0, trimEnd: parseInt(txtTrimEnd.text) || 0,
            prefix: txtPrefix.text, suffix: txtSuffix.text, addNumber: chkNumber.value
        };
        try { GLOBAL_DOC.suspendHistory("穿透批量重命名", "runRenameCore()"); alert("重命名完成！"); } 
        catch(e) { alert("出错: " + e); }
    };

    btnExport.onClick = function() {
        var folder = Folder.selectDialog("请选择导出文件夹 (务必选择Unity工程Assets下目录)");
        if (folder) {
            try {
                GLOBAL_SETTINGS.exportFolder = folder.fsName;
                GLOBAL_SETTINGS.parseText = chkTextAsData.value;
                GLOBAL_SETTINGS.mergeGroups = chkMergeGroups.value;
                win.close(); runExportCore();
            } catch(e) { alert("出错: " + e); }
        }
    };

    btnClose.onClick = function() { win.close(); };
    win.show();
}

function runRenameCore() {
    var selectedIDs = {};
    for (var i = 0; i < GLOBAL_SELECTED_LAYERS.length; i++) {
        selectedIDs[GLOBAL_SELECTED_LAYERS[i].id] = true;
    }
    var globalCounter = 1;

    function traverseDOMForRename(layers, isParentSelected) {
        for (var j = 0; j < layers.length; j++) {
            var node = layers[j];
            var isSelected = isParentSelected || selectedIDs[node.id];
            
            if (node.typename === "LayerSet") {
                traverseDOMForRename(node.layers, isSelected);
            }
            
            if (isSelected) {
                var isGroup = (node.typename === "LayerSet");
                var shouldRename = (isGroup && GLOBAL_SETTINGS.renameGroups) || (!isGroup && GLOBAL_SETTINGS.renameLayers);
                if (shouldRename) {
                    var newName = node.name; 
                    var s = GLOBAL_SETTINGS;
                    
                    if (s.trimStart + s.trimEnd < newName.length) {
                        newName = newName.substring(s.trimStart, newName.length - s.trimEnd);
                    } else if (s.trimStart > 0 || s.trimEnd > 0) {
                        newName = "";
                    }
                    
                    if (s.prefix !== "") newName = s.prefix + newName;
                    if (s.suffix !== "") newName = newName + s.suffix;
                    if (s.addNumber) newName = newName + padZero(globalCounter++, 2);
                    
                    node.name = newName; 
                }
            }
        }
    }
    traverseDOMForRename(GLOBAL_DOC.layers, false);
}

function runExportCore() {
    var selectedIDs = {};
    for (var i = 0; i < GLOBAL_SELECTED_LAYERS.length; i++) {
        selectedIDs[GLOBAL_SELECTED_LAYERS[i].id] = true;
    }

    var exportTargets = []; 
    function traverseDOM(layers, isParentSelected) {
        for (var j = 0; j < layers.length; j++) { 
            var node = layers[j];
            var isSelected = isParentSelected || selectedIDs[node.id];
            
            if (node.typename === "LayerSet") {
                if (isSelected && GLOBAL_SETTINGS.mergeGroups) {
                    exportTargets.push(node);
                } else {
                    traverseDOM(node.layers, isSelected);
                }
            } else {
                if (isSelected) exportTargets.push(node);
            }
        }
    }
    traverseDOM(GLOBAL_DOC.layers, false);

    var sceneData = { canvasWidth: GLOBAL_DOC.width.as("px"), canvasHeight: GLOBAL_DOC.height.as("px"), layers: [] };
    var folderStr = GLOBAL_SETTINGS.exportFolder;
    var zOrderCounter = exportTargets.length; 

    var winProgress = new Window("palette", "正在导出，请稍候...");
    var pb = winProgress.add("progressbar", [12, 12, 300, 24], 0, exportTargets.length);
    var lblProgress = winProgress.add("statictext", undefined, "准备中...");
    winProgress.show();

    var originalRulerUnits = app.preferences.rulerUnits; 
    app.preferences.rulerUnits = Units.PIXELS;

    for (var k = 0; k < exportTargets.length; k++) {
        var layer = exportTargets[k];
        pb.value = k + 1; 
        lblProgress.text = "处理中 (" + (k+1) + "/" + exportTargets.length + "): " + layer.name; 
        winProgress.update();

        var currentZ = zOrderCounter--; 

        var isEmptyLayer = false; 
        var x = 0, y = 0, w = 0, h = 0;
        try { 
            var bounds = layer.bounds; 
            x = bounds[0].as("px"); 
            y = bounds[1].as("px");
            w = bounds[2].as("px") - x; 
            h = bounds[3].as("px") - y;
            if (w <= 0 || h <= 0) isEmptyLayer = true;
        } catch(e) { isEmptyLayer = true; } 

        var safeName = layer.name.replace(/[\\\/\:\*\?\"\<\>\|]/g, "_");
        
        var parentPathStr = "Root";
        if (layer.parent && layer.parent.typename === "LayerSet") {
            parentPathStr = "";
            var p = layer.parent;
            while (p && p.typename === "LayerSet") {
                parentPathStr = p.name + (parentPathStr === "" ? "" : "/" + parentPathStr);
                p = p.parent;
            }
            parentPathStr = "Root/" + parentPathStr;
        }

        var isTextLayer = (layer.typename !== "LayerSet" && layer.kind === LayerKind.TEXT);

        var layerData = {
            name: safeName, type: "Image", parentPath: parentPathStr,
            x: x, y: y, width: w, height: h, opacity: Math.round(layer.opacity), zOrder: currentZ
        };

        if (isEmptyLayer) {
            layerData.type = "Empty"; 
            sceneData.layers.push(layerData); 
            continue; 
        }

        if (isTextLayer && GLOBAL_SETTINGS.parseText) {
            layerData.type = "Text"; 
            layerData.textStr = escapeJSON(layer.textItem.contents);
            layerData.fontSize = Math.round(layer.textItem.size); 
            try { 
                var c = layer.textItem.color.rgb; 
                layerData.color = rgbToHex(c.red, c.green, c.blue); 
            } catch(e) { layerData.color = "FFFFFF"; }
            sceneData.layers.push(layerData); 
            continue; 
        }

        app.activeDocument = GLOBAL_DOC; 
        GLOBAL_DOC.activeLayer = layer;
        var tempDoc = app.documents.add(GLOBAL_DOC.width, GLOBAL_DOC.height, GLOBAL_DOC.resolution, "ExportTemp", NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
        app.activeDocument = GLOBAL_DOC;
        var dupLayer = layer.duplicate(tempDoc, ElementPlacement.PLACEATBEGINNING);
        app.activeDocument = tempDoc;
        try {
            tempDoc.trim(TrimType.TRANSPARENT); 
            var file = new File(folderStr + "/" + safeName + ".png");
            var options = new ExportOptionsSaveForWeb(); 
            options.format = SaveDocumentType.PNG; 
            options.PNG8 = false; 
            tempDoc.exportDocument(file, ExportType.SAVEFORWEB, options);
        } catch(e) {}
        tempDoc.close(SaveOptions.DONOTSAVECHANGES); 
        sceneData.layers.push(layerData);
    }

    app.preferences.rulerUnits = originalRulerUnits; 
    app.activeDocument = GLOBAL_DOC; 
    winProgress.close();

    var jsonFile = new File(folderStr + "/ps_scene_data.json"); 
    jsonFile.open("w");
    jsonFile.encoding = "UTF-8"; 
    jsonFile.write(buildJSON(sceneData)); 
    jsonFile.close();
    
    alert("⚡ 绝对视觉树扫描导出完成！");
}

// ==========================================
// 【终极修复区】：修复 PS "无背景层时索引偏移-1" 的旷世 Bug
// ==========================================
function getSelectedLayersInfo() {
    var infos = [];
    try {
        var ref = new ActionReference(); 
        ref.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        var docDesc = executeActionGet(ref);
        
        // 【核心探针】：检测是否有背景图层
        var hasBg = false;
        if (docDesc.hasKey(stringIDToTypeID("hasBackgroundLayer"))) {
            hasBg = docDesc.getBoolean(stringIDToTypeID("hasBackgroundLayer"));
        }
        
        // 如果没有背景层，所有 targetLayers 返回的索引都会莫名其妙少 1，必须强行补上！
        var offset = hasBg ? 0 : 1;

        if (docDesc.hasKey(stringIDToTypeID("targetLayers"))) {
            var list = docDesc.getList(stringIDToTypeID("targetLayers"));
            for (var i = 0; i < list.count; i++) {
                // 加上偏移量，提取出物理世界里真正的图层索引
                var rawIndex = list.getReference(i).getIndex();
                var trueIndex = rawIndex + offset; 
                
                var info = getLayerInfoByIndex(trueIndex);
                if (info) infos.push(info);
            }
        } else {
            // 对于单选的情况，最直接无风险的方式是绕过索引读取，直接读 ActiveLayer 的内存 ID
            var activeLayer = app.activeDocument.activeLayer;
            infos.push({ 
                id: activeLayer.id, 
                name: activeLayer.name, 
                isFolder: activeLayer.typename === "LayerSet" 
            });
        }
    } catch (e) {
        // 极致兜底
        try { 
            var layer = app.activeDocument.activeLayer; 
            infos.push({ id: layer.id, name: layer.name, isFolder: layer.typename === "LayerSet" }); 
        } catch(ex) {}
    }
    return infos;
}

function getLayerInfoByIndex(index) {
    try {
        var ref = new ActionReference();
        ref.putIndex(charIDToTypeID("Lyr "), index);
        var desc = executeActionGet(ref);
        var sectionType = typeIDToStringID(desc.getEnumerationValue(stringIDToTypeID("layerSection")));
        if (sectionType === "layerSectionEnd") return null;
        
        return { 
            id: desc.getInteger(stringIDToTypeID("layerID")), 
            name: desc.getString(charIDToTypeID("Nm  ")), 
            isFolder: (sectionType === "layerSectionStart") 
        };
    } catch (e) { return null; }
}

function padZero(num, length) { 
    var str = "" + num; 
    while (str.length < length) str = "0" + str; 
    return str; 
}

function escapeJSON(str) { 
    if (!str) return ""; 
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, ''); 
}

function rgbToHex(r, g, b) { 
    function toHex(c) { 
        var hex = Math.round(c).toString(16); 
        return hex.length === 1 ? "0" + hex : hex; 
    } 
    return toHex(r) + toHex(g) + toHex(b); 
}

function buildJSON(data) {
    var str = '{\n  "canvasWidth": ' + data.canvasWidth + ',\n  "canvasHeight": ' + data.canvasHeight + ',\n  "layers": [\n';
    for (var i = 0; i < data.layers.length; i++) {
        var l = data.layers[i];
        str += '    {\n      "name": "' + l.name + '",\n      "type": "' + l.type + '",\n      "parentPath": "' + l.parentPath + '",\n';
        str += '      "x": ' + l.x + ',\n      "y": ' + l.y + ',\n      "width": ' + l.width + ',\n      "height": ' + l.height + ',\n      "opacity": ' + l.opacity + ',\n      "zOrder": ' + l.zOrder;
        if (l.type === "Text") { 
            str += ',\n      "textStr": "' + l.textStr + '",\n      "fontSize": ' + l.fontSize + ',\n      "color": "' + l.color + '"\n'; 
        } else { 
            str += '\n'; 
        }
        str += '    }' + (i < data.layers.length - 1 ? ',' : '') + '\n';
    }
    return str + '  ]\n}';
}