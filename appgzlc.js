/* global echarts */
(function () {
  "use strict";
  var STATIC = !!window.STATIC_MODE;
  var DATA_URL = STATIC ? "data.json" : "/api/data";


  var state = {
    data: null,
    mode: "cal",          // cal | core
    years: 0,             // 0 = all
    chart: null,
    //chart2: null,
    lastGenerated: null,
    pollTimer: null,
    buildPoll: null,
  };

  var $ = function (id) { return document.getElementById(id); };

  function pct(v) { return (v  * 0.155) }
  function pct2(v) { return (v * 10000) }

  function fmtPct(v, signed) {
    var s = v >= 0 && signed ? "+" : "";
    return s + v.toFixed(1) + "%";
  }
  function fmtNum(v) {
    return v.toLocaleString("zh-CN", { maximumFractionDigits: 0 });
  }
  function fmtNum2(v) {
    return v.toLocaleString("zh-CN", { maximumFractionDigits: 6 });
  }
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  function setStatus(text, kind) {
    $("statusText").textContent = text;
    var dot = $("dot");
    dot.className = "dot" + (kind ? " " + kind : "");
  }

  function buildOption() {
    //三根线与data.json标签对应，建立联系
    var d = state.data;
    var hsPct = d.hs300.map(pct);
    var bPct = d.sg.map(pct2);
    var cPct = d.xg.map(pct2);
    var dPct = d.jx.map(pct2);
    var ePct = d.gzlc.map(pct2);

    return {
      animation: false,
      grid: { left: 58, right: 70, top: 34, bottom: 74 },
      legend: {
        top: 2, left: 6, itemWidth: 18, itemHeight: 3, icon: "rect",
        textStyle: { fontSize: 12, color: "#444" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "line", label: { backgroundColor: "#555" } },
        backgroundColor: "rgba(255,255,255,.97)",
        borderColor: "#ddd",
        textStyle: { color: "#222", fontSize: 12 },

        formatter: function (ps) {
          if (!ps || !ps.length) return "";
          var i = ps[0].dataIndex;
          //var h = hsPct[i], b = bPct[i], c=cPct[i];

          return (
            //鼠标悬浮显示内容
            '<div style="font-weight:600;margin-bottom:4px">' + d.dates[i] + "</div>" +
            '<div style="color:#7b2d8e">● 上轨 &nbsp;&nbsp;&nbsp;' + fmtNum2(d.sg[i]) + "</div>" +
            '<div style="color:#111">● 沪深300 &nbsp;' + fmtNum(d.hs300[i]) + "</div>" +
            '<div style="color:#111">● 股债利差 &nbsp;' + fmtNum2(d.gzlc[i]) + "</div>" +
            '<div style="color:#111">● 均线 &nbsp;' + fmtNum2(d.jx[i]) + "</div>" +
            '<div style="color:#289500">● 下轨 &nbsp;&nbsp;&nbsp;' + fmtNum2(d.xg[i]) + "</div>"
          );
        },
      },
      xAxis: {
        type: "category",
        data: d.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#ccc" } },
        axisTick: { show: false },
        axisLabel: {
          interval: 0,
          rotate: 90,
          color: "#000000", fontSize: 11,
          formatter: function (v) {
            var y = v.slice(0, 4);       //年份
            var m = v.slice(5, 7);       //月份
            var d = v.slice(8, 10);
            return m === "01" && d === "06" ? y : "";  //仅显示一月6日的年份，有间隔
          },
        },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#777", fontSize: 11, formatter: "{value}%"},
        splitLine: { lineStyle: { color: "#ececec" } },
        axisLine: { show: false },  //轴线
      },
      dataZoom: [
        { type: "inside", start: 0, end: 100, zoomOnMouseWheel: true, moveOnMouseMove: true },
        { type: "slider", height: 18, bottom: 10, borderColor: "#e2e2e2",
          fillerColor: "rgba(123,45,142,.10)", handleStyle: { color: "#7b2d8e" },
          textStyle: { color: "#888", fontSize: 10 } },
      ],
      series: [
        {
          name: "沪深300",
          type: "line",
          data: hsPct,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.2, color: "#042cf8" },
          itemStyle: { color: "#042cf8" },
          emphasis: { disabled: true },
          markPoint: {
            symbol: "circle",
            symbolSize: 17,
            itemStyle: { color: "rgba(255,255,255,0)", borderColor: "#e03131", borderWidth: 2 },
            label: {
              show: true, position: "bottom", distance: 4,
              formatter: function (p) { return p.value; },
              color: "#cbcbcb", fontSize: 10, fontWeight: 600,
            },
            //data: marks,
          },
        },
        /* 四根线   */
        {
          name: "股债利差",
          type: "line",
          data: ePct,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.6, color: "#ff0000" },
          itemStyle: { color: "#fc0000" },
          emphasis: { disabled: true },
        },
        {
          name: "均线",
          type: "line",
          data: dPct,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.2, color: "#cbcbcb" },
          itemStyle: { color: "#cbcbcb" },
          emphasis: { disabled: true },
        },
        {
          name: "上轨",
          type: "line",
          data: bPct,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.4, color: "#289500" },
          itemStyle: { color: "#289500" },
          emphasis: { disabled: true },
        },
        {
          name: "下轨",
          type: "line",
          data: cPct,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.4, color: "#7b2d8e" },
          itemStyle: { color: "#7b2d8e" },
          emphasis: { disabled: true },
        },
      ],
    };
  }

  function buildOption2() {
    //三根线与data.json标签对应，建立联系
    var d = state.data;
    var hsPct2 = d.hs300.map(pct);
    var bPct2 = d.sg.map(pct2);
    var cPct2 = d.xg.map(pct2);

    return {
      animation: false,
      grid: { left: 58, right: 70, top: 34, bottom: 74 },
      legend: {
        top: 2, left: 6, itemWidth: 18, itemHeight: 3, icon: "rect",
        textStyle: { fontSize: 12, color: "#444" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "line", label: { backgroundColor: "#555" } },
        backgroundColor: "rgba(255,255,255,.97)",
        borderColor: "#ddd",
        textStyle: { color: "#222", fontSize: 12 },

        formatter: function (ps) {
          if (!ps || !ps.length) return "";
          var i = ps[0].dataIndex;
          //var h = hsPct[i], b = bPct[i], c=cPct[i];

          return (
            //鼠标悬浮显示内容
            '<div style="font-weight:600;margin-bottom:4px">' + d.dates[i] + "</div>" +
            '<div style="color:#ff0000">● 上轨 &nbsp;&nbsp;&nbsp;' + fmtNum2(d.sg[i]) + "</div>" +
            '<div style="color:#111">● 上证指数 &nbsp;' + fmtNum(d.hs300[i]) + "</div>" +
            '<div style="color:#058900">● 下轨 &nbsp;&nbsp;&nbsp;' + fmtNum2(d.xg[i]) + "</div>"
          );
        },
      },
      xAxis: {
        type: "category",
        data: d.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#ccc" } },
        axisTick: { show: false },
        axisLabel: {
          interval: 0,
          rotate: 90,
          color: "#777", fontSize: 11,
          formatter: function (v) {
            var y = v.slice(0, 4);       //年份
            var m = v.slice(5, 7);       //月份
            var d = v.slice(8, 10);
            return m === "01" && d === "06" ? y : "";  //仅显示一月6日的年份，有间隔
          },
        },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#777", fontSize: 11, formatter: function(value)
          {
            var texts = [];
            if (value==300) {texts.push('熊3');}
            else if (value==400) {texts.push('牛4');}
            return texts;
          }
          },
        splitLine: { lineStyle: { color: "#ececec" } },
        axisLine: { show: false },  //轴线
      },
      dataZoom: [
        { type: "inside", start: 0, end: 100, zoomOnMouseWheel: true, moveOnMouseMove: true },
        { type: "slider", height: 18, bottom: 10, borderColor: "#e2e2e2",
          fillerColor: "rgba(123,45,142,.10)", handleStyle: { color: "#7b2d8e" },
          textStyle: { color: "#888", fontSize: 10 } },
      ],
      series: [
        {
          name: "沪深300",
          type: "line",
          data: hsPct2,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.0, color: "#cbcbcb" },
          itemStyle: { color: "#cbcbcb" },
          emphasis: { disabled: true },
          markPoint: {
            symbol: "circle",
            symbolSize: 17,
            itemStyle: { color: "rgba(255,255,255,0)", borderColor: "#e03131", borderWidth: 2 },
            label: {
              show: true, position: "bottom", distance: 4,
              formatter: function (p) { return p.value; },
              color: "#2a47c9", fontSize: 10, fontWeight: 600,
            },
            //data: marks,
          },
        },
        /* 两根线   */
        {
          name: "上轨",
          type: "line",
          data: bPct2,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 2.6, color: "#ff0000" },
          itemStyle: { color: "#ff0000" },
          emphasis: { disabled: true },
        },
        {
          name: "下轨",
          type: "line",
          data: cPct2,
          showSymbol: false,
          sampling: "lttb",
          lineStyle: { width: 1.6, color: "#058900" },
          itemStyle: { color: "#058900" },
          emphasis: { disabled: true },
        },
      ],
    };
  }

  function render() {
    //渲染曲线区域
    if (!state.chart) {
      state.chart = echarts.init($("chart"), null, { renderer: "canvas" });
      state.chart.on("dblclick", function () { setRange(0); });
    }
    var prev = null;
    //渲染放大缩小
    try {
      var o = state.chart.getOption();
      if (o && o.dataZoom && o.dataZoom[0] && o.dataZoom[0].start != null) {
        prev = { start: o.dataZoom[0].start, end: o.dataZoom[0].end };
      }
    } catch (e) { /* first render */ }
    //渲染放大缩小
    state.chart.setOption(buildOption(), true);
    if (prev) {
      state.chart.dispatchAction({ type: "dataZoom", start: prev.start, end: prev.end });
    } else {
      applyZoom();
    }
  }

  function render2() {
    //渲染曲线区域
    console.log("render2")
    if (!state.chart2) {
      state.chart2 = echarts.init($("chart2"), null, { renderer: "canvas" });
      state.chart2.on("dblclick", function () { setRange(0); });
    }
    var prev2 = null;
    //渲染放大缩小
    try {
      var o = state.chart2.getOption();
      if (o && o.dataZoom && o.dataZoom[0] && o.dataZoom[0].start != null) {
        prev2 = { start: o.dataZoom[0].start, end: o.dataZoom[0].end };
      }
    } catch (e) { /* first render */ }
    //渲染放大缩小
    state.chart2.setOption(buildOption2(), true);
    if (prev2) {
      state.chart2.dispatchAction({ type: "dataZoom", start: prev.start, end: prev.end });
    } else {
      applyZoom2();
    }
  }

  function applyZoom() {
    var d = state.data;
    var n = d.dates.length;
    var start = 0;
    if (state.years > 0) {
      var end0 = new Date(d.dates[n - 1]);
      var y = end0.getFullYear() - state.years;
      var iso = y + "-" + String(end0.getMonth() + 1).padStart(2, "0") + "-" + String(end0.getDate()).padStart(2, "0");
      for (var i = 0; i < n; i++) {
        if (d.dates[i] >= iso) { start = i; break; }
      }
    }
    state.chart.dispatchAction({ type: "dataZoom", startValue: start, endValue: n - 1 });
  }
  function applyZoom2() {
    var d = state.data;
    var n = d.dates.length;
    var start = 0;
    if (state.years > 0) {
      var end0 = new Date(d.dates[n - 1]);
      var y = end0.getFullYear() - state.years;
      var iso = y + "-" + String(end0.getMonth() + 1).padStart(2, "0") + "-" + String(end0.getDate()).padStart(2, "0");
      for (var i = 0; i < n; i++) {
        if (d.dates[i] >= iso) { start = i; break; }
      }
    }
    state.chart2.dispatchAction({ type: "dataZoom", startValue: start, endValue: n - 1 });
  }
  function setRange(years) {
    state.years = years;
    var btns = document.querySelectorAll("#range button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("on", parseInt(btns[i].dataset.y, 10) === years);
    }
    if (state.data)  applyZoom(), applyZoom2();
  }

  function renderStats() {
    var d = state.data;
    /*
      date.json内容传入
    */
    var n = d.dates.length - 1;
    console.log(n)
    /* 三根线 数据数量n = 304  上证指数h = 3599.05 上轨b=2599.8 下轨c = */
    var h = d.hs300[n];
    var e = d.gzlc[n];
    var c = d.xg[n];
    var b = d.sg[n];
    var dd = d.jx[n];
    console.log(d)
    /* 下面显示右上侧最新数据 日期 年华等 */
    $("mDate").textContent = d.dates[n];
    $("mSg").innerHTML = fmtNum2(b);
    $("mHs").innerHTML = fmtNum(h);
    $("mXg").innerHTML = fmtNum2(c);
    $("mGzlc").innerHTML = fmtNum2(e);
    $("mJx").innerHTML = fmtNum2(dd);
  }

  /*
  function zoomTo(dateStr) {
    //放大缩小曲线
    var d = state.data;
    var i = d.dates.indexOf(dateStr);
    if (i < 0) return;
    var n = d.dates.length;
    var span = Math.round(252 * 1.5); // ~1.5 years
    var start = Math.max(0, i - span), end = Math.min(n - 1, i + span);
    state.years = -1;
    var btns = document.querySelectorAll("#range button");
    for (var k = 0; k < btns.length; k++) btns[k].classList.remove("on");
    state.chart.dispatchAction({ type: "dataZoom", startValue: start, endValue: end });
    //state.chart2.dispatchAction({ type: "dataZoom", startValue: start, endValue: end });
  }
  */
  function renderFoot() {
    //var m = state.data.meta || {};
    //$("sub").textContent = "2001年6月起公布M2数据 ｜ 数据截至 " + (m.szzs_last || "–");
    //$("foot").innerHTML =
    //  "最后更新：" + (m.generated_at || "–") + "<br>" +
    //  "基金样本：" + (m.n_funds_broad || "–") + " 只（二级债基+偏债混合+一级债基）<br>" +
    //  "标定：按 Wind 885007 于 " + (m.anchor_date || "–") + " 的 " + fmtNum(m.anchor_value || 0) + " 点校准<br>" +
    //  (STATIC ? "<br>静态部署：页面为构建时的数据快照" : "");

  }

  function loadData() {
    //调用数据
    return fetch(DATA_URL, { cache: "no-store" })
      .then(function (r) {
        if (r.status === 503) throw new Error("building");
        return r.json();
      })
      .then(function (d) {
        state.data = d;
        /*
          获得data.json中的数据
          {dates: Array(305), szzs: Array(305), sg: Array(305), xg: Array(305)}
          dates: (305) ['2001-06-29',  …]
          sg:(305) [4841, 5074, …]
          szzs:(305) [2218.03, 1920.32, …]
          xg:(305) [664, 696,  …]
          [[Prototype]]:Object
        */
        state.lastGenerated = (d.meta || {}).generated_at;
        renderStats();
        //renderCrossings();
        //renderFoot();
        render();
        //render2();
        // 静态页面则直接显示曲线，动态页面则不显示
        if (STATIC) {
          setStatus("静态快照 · " + ((d.meta || {}).generated_at || ""), "");
        } else {
          setStatus("数据就绪 · " + (d.meta || {}).generated_at, "");
        }
      });
  }

  //动态页面，数据延迟，未使用
  function pollMeta() {
    return fetch("/api/meta", { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (m) {
        if (m.running) {
          setStatus("重建中 " + Math.round((m.progress || 0) * 100) + "% · " + (m.stage || ""), "busy");
          $("progress").style.display = "block";
          $("progress").firstElementChild.style.width = ((m.progress || 0) * 100) + "%";
          $("refresh").disabled = true;
        } else {
          $("progress").style.display = "none";
          $("refresh").disabled = false;
          if (m.error) {
            setStatus("上次重建失败：" + m.error, "err");
          } else if (state.data) {
            setStatus("数据就绪 · " + ((state.data.meta || {}).generated_at || ""), "");
          }
        }
        if (state.data && m.generated_at && m.generated_at !== state.lastGenerated && !m.running) {
          toast("数据已更新");
          loadData();
        }
        return m;
      })
      .catch(function () {});
  }

  function startRefresh() {
    //静态页面，页面提醒语句    
    if (STATIC) {
      toast("静态部署：更新需在本地重建数据后重新推送");
      return;
    }
    setStatus("请求刷新…", "busy");
    //动态页面，数据延迟等待
    fetch("/api/refresh", { method: "POST" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        toast(j.started ? "已开始重建，约 1–3 分钟" : "已有任务在跑");
        $("progress").style.display = "block";
        clearInterval(state.buildPoll);
        state.buildPoll = setInterval(function () {
          pollMeta().then(function (m) {
            if (m && !m.running) {
              clearInterval(state.buildPoll);
              loadData();
            }
          });
        }, 2000);
      }
    );

  }

  function boot() {
    //调用数据 data.json
    loadData().then(function () {
      //动态页面，则延时等待数据
      if (!STATIC) startPoll();
    }).catch(function (e) {
      if (String(e).indexOf("building") >= 0) {
        //数据传递给各参数
        setStatus("首次构建数据中，请稍候…", "busy");
        $("progress").style.display = "block";
        //$("progress2").style.display = "block";
        setTimeout(boot, 2500);
      } else {
        setStatus("加载失败", "err");
      }
    });
  }
  function startPoll() {
    //动态网络获取等待延时，未使用
    setInterval(pollMeta, 60000);
  }

  function init() {
    //上部5个按钮：全部----10年等
    document.querySelectorAll("#range button").forEach(function (b) {
      b.onclick = function () { setRange(parseInt(b.dataset.y, 10)); };
    });
    $("refresh").onclick = startRefresh;
    //静态页面，右上角的 刷新 按钮不显示
    if (STATIC) {
      $("refresh").style.display = "none";
    }
    //右上角第2个按钮，原来是取两种不同线，现在弃用，待处理
    $("mode").onclick = function () {
      state.mode = state.mode === "cal" ? "core" : "cal";
      $("mode").textContent = state.mode === "cal" ? "数据选择未使用" : "数据选择未使用";
      renderStats();
      render();
      //render2();
    };

    window.addEventListener("resize", function () { if (state.chart) state.chart.resize(); });
    //window.addEventListener("resize", function () { if (state.chart2) state.chart2.resize(); });
    boot();
  }
  
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  
  
})();
