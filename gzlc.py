# -*- coding: utf-8 -*-
from pathlib import Path
import pandas as pd
import numpy as np
import json as json
import akshare as ak
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
M2_SOURCEFILE = ROOT / "M2-202610.csv"
GZLC_SOURCEFILE = ROOT / "股债利差_沪深300.csv"
TMP1_FILE = ROOT / "tt1.csv"
TMP2_FILE = ROOT / "tt2.csv"
TMP3_FILE = ROOT / "tt3.csv"

def load_csv(path: Path) -> pd.DataFrame:
    if not path.exists() or path.stat().st_size == 0:
        return pd.DataFrame()
    try:
        df = pd.read_csv(path)
    except pd.errors.EmptyDataError:
        return pd.DataFrame()
    if "date" in df.columns:
        df["date"] = pd.to_datetime(df["date"], errors="coerce").dt.tz_localize(None).dt.normalize()
    return df

def ensure_akshare():
    if ak is None:
        raise RuntimeError("尚未安装 AkShare。请执行：pip install -r requirements.txt")
    
def now_cn() -> datetime:
    return datetime.now(ZoneInfo("Asia/Shanghai"))

def main(force=False, verbose=True):
    print(f"开始运行主程序")
    #打开原有股债利差文件，获取最后一天日期，设置索引，按日期降序排序
    gzlc_old = load_csv(GZLC_SOURCEFILE)
    gzlc_old["date"] = pd.to_datetime(gzlc_old["date"], format="%Y-%m-%d")
    last = len(gzlc_old)                       #最后一天的索引个数值
    last_date = datetime.strftime(gzlc_old.loc[len(gzlc_old)-1, "date"], "%Y-%m-%d"); #最后一天日期
    #print(f"原表格最后日期", last_date)

    ensure_akshare()
    #获取沪深300收益率等，仅提供月线和最后一个交易日的数据，只有不断累极最后一个交易日
    try:
        syl = ak.stock_index_pe_lg(symbol="沪深300")
        #删除不需要的列
        syl = syl.drop(labels=["等权静态市盈率","静态市盈率","静态市盈率中位数","等权滚动市盈率"],axis=1)
        #date格式化 将 2026-05-05 改为 2026-05-05，会多出date列，删除日期列
        syl["date"] = pd.to_datetime(syl["日期"],format='mixed')
        syl = syl.drop(labels=["日期"],axis=1)
        # 按时间倒排序， 1991年第一行
        syl = syl.drop_duplicates("date", keep="last").sort_values("date", ascending=True)
        #清理无效行
        syl = pd.DataFrame.dropna(syl)
        syl_last_date = datetime.strftime(syl.loc[len(syl)-1, "date"], "%Y-%m-%d")
        syl.to_csv(TMP2_FILE, index=False)
    except Exception as e:
        print(f"akshare服务器未获取 ak.ak.stock_a_gxl_lg 股息率")
    #print(f"沪深300收益率最新日期", syl_last_date)

    #比较日期，有新日期，则处理
    if syl_last_date > last_date:
        print("有新日期，处理开始")
        try:
            #获取10年期国债收益率 2002-01-04起，日线
            gzsyl = ak.bond_zh_us_yield_em()
            #删除其他列
            gzsyl_new = gzsyl[["日期", "中国国债收益率10年"]].copy()
            #改标签名称 "date", "gzsyl""
            gzsyl_new.columns = ["date", "gzsyl"]
            #date格式化 将 2026-05-05 改为 2026-05-05
            gzsyl_new["date"] = pd.to_datetime(gzsyl_new["date"],format='mixed')
            # 按时间倒排序， 1991年第一行
            gzsyl_new = gzsyl_new.drop_duplicates("date", keep="last").sort_values("date", ascending=True)
            #清理无效行
            gzsyl_new = pd.DataFrame.dropna(gzsyl_new)
            gzsyl_new.to_csv(TMP1_FILE, index=False)
        except Exception as e:
            print(f"akshare服务器未获取 ak.bond_zh_us_yield_em 国债收益率")
        #合并滚动市盈率和10年期国债收益率
        gzsyl_syl = pd.merge(gzsyl_new, syl, on="date", how="inner")
        #列名 指数 改为 hs300
        gzsyl_syl = gzsyl_syl.rename(columns={"指数" : "hs300"})
        gzsyl_syl = gzsyl_syl.drop_duplicates()
        #计算股债利差
        gzsyl_syl["gzlc"] = (1 / gzsyl_syl["滚动市盈率"]) - (gzsyl_syl["gzsyl"] / 100)
        #取出缺少的最后一个 date和股债利差
        gzsyl_syl_last = gzsyl_syl.tail(1)
        #print(gzsyl_syl.tail(1)["hs300"].values)  #指数
        #print(gzsyl_syl.columns) #['date', 'gzsyl', 'hs300', '滚动市盈率', '滚动市盈率中位数', 'gzlc']

        gzsyl_syl_last = gzsyl_syl_last.drop("gzsyl", axis=1)
        gzsyl_syl_last = gzsyl_syl_last.drop("滚动市盈率", axis=1)
        gzsyl_syl_last = gzsyl_syl_last.drop("滚动市盈率中位数", axis=1)

        gzsyl_syl_last["date"] = pd.to_datetime(gzsyl_syl_last["date"], format="%Y-%m-%d")
        gzsyl_syl_last_date = datetime.strftime(gzsyl_syl_last.loc[len(syl)-1, "date"], "%Y-%m-%d")

        if syl_last_date == gzsyl_syl_last_date:
            #print(f"新日期一致，开始合并表格，计算股债利差的均值、标准差、上轨、下轨", gzsyl_syl_last_date)
            #加入 gzlc_old，缺少的最后一个 date、hs300和股债利差
            gzlc_old.loc[last, "date"] = gzsyl_syl_last.tail(1)["date"].values
            gzlc_old.loc[last, "gzlc"] = gzsyl_syl_last.tail(1)["gzlc"].values
            gzlc_old.loc[last, "hs300"] = gzsyl_syl.tail(1)["hs300"].values
            #设置 2年半 采样周期
            n = 425
            #计算 股债利差 的 标准差，注意：第一个标准差是NaN空值，先取出第一个上轨、下轨
            gzlc_old_sg1 = gzlc_old.head(1)["sg"].values
            gzlc_old_xg1 = gzlc_old.head(1)["xg"].values
            m = gzlc_old['gzlc'].rolling(window=n, min_periods=1).apply(pd.Series.std)
            #计算 股债利差 的 平均数
            gzlc_data_jx = gzlc_old['gzlc'].rolling(window=n, min_periods=1).apply(pd.Series.mean)
            gzlc_old.loc[last, "jx"] = gzlc_data_jx.tail(1).values
            #计算 上轨
            gzlc_data_sg = gzlc_data_jx + 2 * m
            gzlc_old.loc[last, "sg"] = gzlc_data_sg.tail(1).values
            #计算 下轨
            gzlc_data_xg = gzlc_data_jx - 2 * m
            gzlc_old.loc[last, "xg"] = gzlc_data_xg.tail(1).values
            # 日期 和 股债利差 原值
            #gzlc_data_rq = gzlc_old["date"].values
            gzlc_data_rq = pd.to_datetime(gzlc_old["date"].values).strftime("%Y-%m-%d").tolist()
            #print(gzlc_data_rq)
            gzlc_data_gzlc = gzlc_old['gzlc'].values
            print("计算结束")
            #计算完毕，处理第一个标准差是NaN空值，放回原来的第一个上轨、下轨，写回原文件
            gzlc_old.loc[0, "sg"] = gzlc_old_sg1
            gzlc_data_sg[0] = gzlc_old_sg1
            gzlc_old.loc[0, "xg"] = gzlc_old_xg1
            gzlc_data_xg[0] = gzlc_old_xg1
            gzlc_data_hs300 = gzlc_old["hs300"]

            gzlc_old.to_csv(GZLC_SOURCEFILE, index=False)
            json_data = {
                "dates": gzlc_data_rq,
                "hs300": [round(float(v), 2) for v in gzlc_data_hs300],
                "gzlc":[round(float(v), 5) for v in gzlc_data_gzlc],
                "jx":[round(float(v), 5) for v in gzlc_data_jx],
                "sg":[round(float(v), 5) for v in gzlc_data_sg],
                "xg":[round(float(v), 5) for v in gzlc_data_xg],
            }
            tmp = "gzlc_data.json"
            json.dump(json_data, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)

        print("新日期处理完成")
    print(f"主程序运行结束")
if __name__ == "__main__":
    main()
