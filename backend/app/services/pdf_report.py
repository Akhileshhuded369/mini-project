from datetime import datetime
from io import BytesIO
from typing import Dict, Any
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


def generate_land_analysis_pdf(analysis: Dict[str, Any], report_id: str) -> bytes:
    """Generate a downloadable PDF report for a completed land analysis."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "AquaTitle",
        parent=styles["Heading1"],
        textColor=colors.HexColor("#041B2D"),
        fontSize=18,
        spaceAfter=6,
    )
    h2_style = ParagraphStyle(
        "AquaH2",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#168BFF"),
        fontSize=12,
        spaceBefore=12,
        spaceAfter=4,
    )

    story = []
    story.append(Paragraph("AquaPredict AI — Regional Groundwater Assessment Report", title_style))
    story.append(
        Paragraph(
            f"Report ID: <b>{report_id}</b> &nbsp;|&nbsp; Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 10))

    gps = analysis.get("gps", {})
    story.append(Paragraph("1. Selected Land &amp; Location", h2_style))
    loc_data = [
        ["Land Name", str(analysis.get("land_name", "N/A"))],
        ["District / Taluk", f"{analysis.get('district_name') or 'N/A'} / {analysis.get('taluk_name') or 'N/A'}"],
        ["Village", str(analysis.get("village") or "N/A")],
        ["GPS Coordinates", f"{gps.get('latitude')}, {gps.get('longitude')}"],
        ["Land Area (Acres)", str(analysis.get("land_area_acres") or "N/A")],
        ["Purpose", str(analysis.get("purpose") or "Agricultural")],
    ]
    t1 = Table(loc_data, colWidths=[160, 340])
    t1.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E6F7FA")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(t1)

    gw = analysis.get("groundwater_summary", {})
    story.append(Paragraph("2. Regional Groundwater Depth Summary", h2_style))
    gw_data = [
        ["Latest Measurement", f"{gw.get('latest_depth_m')} m bgl ({gw.get('latest_date') or 'N/A'})"],
        ["Average Depth", f"{gw.get('average_depth_m')} m bgl"],
        ["Min / Max Depth", f"{gw.get('min_depth_m')} / {gw.get('max_depth_m')} m bgl"],
        ["Data Coverage", f"{analysis.get('data_coverage', {}).get('observation_count', 0)} observations ({analysis.get('data_coverage', {}).get('scope')})"],
    ]
    t2 = Table(gw_data, colWidths=[160, 340])
    t2.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E6F7FA")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(t2)

    pred = analysis.get("prediction", {})
    story.append(Paragraph("3. Machine Learning Prediction", h2_style))
    if pred.get("available"):
        story.append(
            Paragraph(
                f"Predicted Depth: <b>{pred.get('predicted_depth_m')} m bgl</b> (±{pred.get('uncertainty_m')} m) "
                f"using {pred.get('model_name')} (RMSE: {pred.get('model_rmse_m')} m, R²: {pred.get('model_r2')}).",
                styles["Normal"],
            )
        )
    else:
        story.append(Paragraph(pred.get("message", "Insufficient data for reliable groundwater prediction."), styles["Normal"]))

    stations = analysis.get("nearest_stations", [])
    story.append(Paragraph("4. Nearest Monitoring Stations", h2_style))
    if stations:
        st_rows = [["Station Name", "District / Taluk", "Distance (km)"]]
        for s in stations[:5]:
            st_rows.append([s.get("station_name", ""), f"{s.get('district_name') or '-'} / {s.get('taluk_name') or '-'}", str(s.get("distance_km"))])
        t3 = Table(st_rows, colWidths=[210, 190, 100])
        t3.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#041B2D")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(t3)
    else:
        story.append(Paragraph("No geocoded monitoring stations found in database.", styles["Normal"]))

    wq = analysis.get("water_quality", {})
    story.append(Paragraph("5. Water Quality Overview", h2_style))
    story.append(
        Paragraph(
            f"Records: {wq.get('record_count', 0)} | pH: {wq.get('ph')} | EC: {wq.get('ec')} | TDS: {wq.get('tds')} | "
            f"Nitrate: {wq.get('nitrate')} | Fluoride: {wq.get('fluoride')}. {wq.get('note', '')}",
            styles["Normal"],
        )
    )

    assess = analysis.get("assessment", {})
    story.append(Paragraph("6. Regional Assessment & Recommendations", h2_style))
    story.append(Paragraph(f"<b>Category:</b> {assess.get('category', 'N/A')}", styles["Normal"]))
    for f in assess.get("factors", []):
        story.append(Paragraph(f"• {f}", styles["Normal"]))
    for rec in assess.get("recommendations", []):
        story.append(Paragraph(f"→ {rec}", styles["Normal"]))

    story.append(Spacer(1, 10))
    story.append(
        Paragraph(
            f"<b>Scientific Limitations:</b> {assess.get('scientific_limitation', '')}",
            styles["Normal"],
        )
    )

    doc.build(story)
    return buffer.getvalue()

