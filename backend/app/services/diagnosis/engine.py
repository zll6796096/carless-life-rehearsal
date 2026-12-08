from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from datetime import datetime

from app.domain.models import (
    DataQualityWarning,
    Destination,
    DestinationCategory,
    DiagnosisDataSource,
    DiagnosisRequest,
    FeasibilityResult,
    FeasibilityStatus,
    LifeDiagnosis,
    MobilityProfile,
    RoundTripPlan,
)
from app.services.rehearsal.engine import missed_connection_note
from app.services.routing.otp import _unavailable
from app.services.routing.provider import get_routing_provider

DEFAULT_CATEGORY_WEIGHTS: dict[DestinationCategory, float] = {
    DestinationCategory.SUPERMARKET: 0.25,
    DestinationCategory.HOSPITAL: 0.30,
    DestinationCategory.PHARMACY: 0.15,
    DestinationCategory.CITY_HALL: 0.10,
    DestinationCategory.STATION: 0.10,
    DestinationCategory.SOCIAL: 0.10,
}

STATUS_POINTS: dict[FeasibilityStatus, float] = {
    FeasibilityStatus.OK: 100.0,
    FeasibilityStatus.CAUTION: 65.0,
    FeasibilityStatus.SUPPORT_NEEDED: 25.0,
    FeasibilityStatus.UNKNOWN: 0.0,
}


def calculate_life_score(
    status_by_category: Mapping[DestinationCategory, FeasibilityStatus]
    | Iterable[tuple[DestinationCategory, FeasibilityStatus]],
) -> float:
    """Weight only assessed categories, averaging multiple outings within each category."""
    entries = (
        status_by_category.items()
        if isinstance(status_by_category, Mapping)
        else status_by_category
    )
    points: dict[DestinationCategory, list[float]] = defaultdict(list)
    for category, status in entries:
        if status != FeasibilityStatus.UNKNOWN:
            points[category].append(STATUS_POINTS[status])
    if not points:
        return 0.0
    weight = sum(DEFAULT_CATEGORY_WEIGHTS[category] for category in points)
    weighted = sum(
        DEFAULT_CATEGORY_WEIGHTS[category] * sum(values) / len(values)
        for category, values in points.items()
    )
    return round(weighted / weight, 1)


def run_life_diagnosis(request: DiagnosisRequest) -> LifeDiagnosis:
    if not isinstance(request, DiagnosisRequest):
        request = DiagnosisRequest.model_validate(request.model_dump())
    profile = request.selected_mobility_profile
    warnings: list[DataQualityWarning] = []
    item_results: list[FeasibilityResult] = []
    data_source = (
        DiagnosisDataSource.FIXTURE
        if request.mock_transport_results
        else DiagnosisDataSource.ROUTING_PROVIDER
    )
    if data_source == DiagnosisDataSource.FIXTURE:
        warnings.append(
            DataQualityWarning(
                code="fixture_data_only",
                message_ja="現在はデモデータによる判定です。",
                level="warning",
            )
        )

    confirmed_checks = 0
    for destination in request.destinations:
        round_trip = request.mock_transport_results.get(destination.id)
        if round_trip is None:
            provider = get_routing_provider(mock_results=request.mock_transport_results)
            outbound = (
                provider.plan_trip(
                    origin=request.home_location,
                    destination=destination,
                    departure_time=request.outbound_departure.isoformat(),
                    profile=profile,
                    direction="outbound",
                )
                if request.outbound_departure
                else _unavailable("出発日時が未指定のため判定不能です。")
            )
            return_plan = (
                provider.plan_trip(
                    origin=request.home_location,
                    destination=destination,
                    departure_time=request.return_departure.isoformat(),
                    profile=profile,
                    direction="return",
                )
                if request.return_departure
                else _unavailable("帰宅日時が未指定のため判定不能です。")
            )
            if outbound.provider == "otp" and outbound.available and outbound.legs:
                arrival = datetime.fromisoformat(outbound.legs[-1].end_time)
                if request.return_departure and arrival > request.return_departure:
                    return_plan = _unavailable("到着前に帰りの出発時刻になるため判定不能です。")
            round_trip = RoundTripPlan(outbound=outbound, return_plan=return_plan)
        result = _evaluate_destination(
            destination=destination,
            profile=profile,
            round_trip=round_trip,
        )
        if data_source == DiagnosisDataSource.ROUTING_PROVIDER and request.return_departure:
            result.missed_connection_ja = missed_connection_note(
                round_trip, request.return_departure
            )
        if destination.lat is not None and destination.lon is not None:
            confirmed_checks += _confirmed_checks(round_trip, profile.avoid_stairs)
        warnings.extend(result.warnings)
        item_results.append(result)

    life_score = calculate_life_score((item.category, item.status) for item in item_results)
    requested_checks = len(item_results) * (3 if profile.avoid_stairs else 2)
    data_confidence = round(confirmed_checks / requested_checks, 2) if requested_checks else 0.0
    if data_source == DiagnosisDataSource.FIXTURE:
        data_confidence = min(data_confidence, 0.75)

    return LifeDiagnosis(
        outbound_departure=getattr(request, "outbound_departure", None),
        return_departure=getattr(request, "return_departure", None),
        origin_label=request.home_location.name,
        life_score=life_score,
        summary_ja=_summary_ja(item_results),
        item_results=item_results,
        data_source=data_source,
        data_confidence=data_confidence,
        data_quality_warnings=warnings,
        next_recommended_action=_next_recommended_action(item_results),
    )


def _evaluate_destination(
    *,
    destination: Destination,
    profile: MobilityProfile,
    round_trip: RoundTripPlan | None,
) -> FeasibilityResult:
    if destination.lat is None or destination.lon is None:
        warning = DataQualityWarning(
            code="missing_destination_coordinates",
            message_ja=f"{destination.name}の位置情報が不足しているため判定不能です。",
            destination_id=destination.id,
            field="lat_lon",
        )
        return FeasibilityResult(
            destination_id=destination.id,
            destination_name=destination.name,
            category=destination.category,
            status=FeasibilityStatus.UNKNOWN,
            reasons_ja=["位置情報が不足しているため、信頼できる判定ができません。"],
            warnings=[warning],
        )

    if round_trip is None or round_trip.outbound is None:
        warning = DataQualityWarning(
            code="missing_transport_plan",
            message_ja=f"{destination.name}への交通データが不足しているため判定不能です。",
            destination_id=destination.id,
        )
        return FeasibilityResult(
            destination_id=destination.id,
            destination_name=destination.name,
            category=destination.category,
            status=FeasibilityStatus.UNKNOWN,
            reasons_ja=["交通データが不足しているため、信頼できる判定ができません。"],
            warnings=[warning],
        )

    outbound = round_trip.outbound
    return_plan = round_trip.return_plan
    if not outbound.available or (return_plan is not None and not return_plan.available):
        warning = DataQualityWarning(
            code="routing_provider_unavailable",
            message_ja=f"{destination.name}の経路データを取得できないため判定不能です。",
            destination_id=destination.id,
        )
        return FeasibilityResult(
            destination_id=destination.id,
            destination_name=destination.name,
            category=destination.category,
            status=FeasibilityStatus.UNKNOWN,
            reasons_ja=["経路データを取得できないため、信頼できる判定ができません。"],
            outbound_summary_ja=outbound.summary_ja,
            return_summary_ja=return_plan.summary_ja if return_plan else None,
            warnings=[warning],
        )
    reasons: list[str] = []
    warnings: list[DataQualityWarning] = []
    status = FeasibilityStatus.OK

    if return_plan is None:
        return FeasibilityResult(
            destination_id=destination.id,
            destination_name=destination.name,
            category=destination.category,
            status=FeasibilityStatus.SUPPORT_NEEDED,
            reasons_ja=["帰りの便が見つからないため、一人での外出は支援が必要です。"],
            outbound_summary_ja=outbound.summary_ja,
            return_summary_ja=None,
        )

    for label, plan in (("行き", outbound), ("帰り", return_plan)):
        if profile.avoid_stairs and not plan.accessibility_verified:
            reasons.append(f"{label}の階段や建物入口の通行条件は未確認です。")
            # Do not let a successful route imply high confidence in accessibility.
            if not any(w.code == "accessibility_unverified" for w in warnings):
                warnings.append(
                    DataQualityWarning(
                        code="accessibility_unverified",
                        message_ja="階段や建物入口の通行条件は未確認です。",
                        destination_id=destination.id,
                    )
                )
        if plan.walk_minutes > profile.walk_minutes:
            reasons.append(
                f"{label}の徒歩時間が{plan.walk_minutes}分で、希望の{profile.walk_minutes}分を超えます。"
            )
        if plan.transfers > profile.max_transfers:
            reasons.append(
                f"{label}の乗り換えが{plan.transfers}回で、希望の{profile.max_transfers}回を超えます。"
            )
        if plan.wait_minutes > profile.max_wait_minutes:
            reasons.append(
                f"{label}の待ち時間が{plan.wait_minutes}分で、希望の{profile.max_wait_minutes}分を超えます。"
            )
        if plan.option_count <= 1:
            reasons.append(f"{label}で選べる便が少なく、予定変更に弱い可能性があります。")
        if plan.has_stairs and profile.avoid_stairs:
            reasons.append(f"{label}で階段を避けにくい可能性があります。")

    if reasons:
        status = FeasibilityStatus.CAUTION

    severe_walk = outbound.walk_minutes > profile.walk_minutes * 1.5 or return_plan.walk_minutes > (
        profile.walk_minutes * 1.5
    )
    severe_transfer = outbound.transfers > profile.max_transfers + 1 or return_plan.transfers > (
        profile.max_transfers + 1
    )
    if severe_walk or severe_transfer:
        status = FeasibilityStatus.SUPPORT_NEEDED

    return FeasibilityResult(
        destination_id=destination.id,
        destination_name=destination.name,
        category=destination.category,
        status=status,
        reasons_ja=reasons or ["希望条件の範囲で、行き帰りの移動を確認できます。"],
        warnings=warnings,
        outbound_summary_ja=outbound.summary_ja,
        return_summary_ja=return_plan.summary_ja,
    )


def _confirmed_checks(round_trip: RoundTripPlan, avoid_stairs: bool) -> int:
    """Count confirmed outward and return legs, plus stair access if requested."""
    directions = (round_trip.outbound, round_trip.return_plan)
    legs = [plan for plan in directions if plan is not None and plan.available]
    access_confirmed = len(legs) == 2 and all(plan.accessibility_verified for plan in legs)
    return len(legs) + int(avoid_stairs and access_confirmed)


def _summary_ja(item_results: list[FeasibilityResult]) -> str:
    if not item_results:
        return "対象となる行き先がありません。"
    labels = {
        FeasibilityStatus.OK: "希望条件内",
        FeasibilityStatus.CAUTION: "注意あり",
        FeasibilityStatus.SUPPORT_NEEDED: "支援が必要",
        FeasibilityStatus.UNKNOWN: "データ不足で判定不能",
    }
    if len(item_results) == 1:
        item = item_results[0]
        return f"{item.destination_name}の往復：{labels[item.status]}。"
    counts = Counter(item.status for item in item_results)
    detail = "、".join(
        f"{text}が{counts[status]}か所" for status, text in labels.items() if counts[status]
    )
    return f"選んだ{len(item_results)}か所の往復：{detail}。"


def _next_recommended_action(item_results: list[FeasibilityResult]) -> str:
    preferred = [
        DestinationCategory.SUPERMARKET,
        DestinationCategory.PHARMACY,
        DestinationCategory.HOSPITAL,
        DestinationCategory.CITY_HALL,
        DestinationCategory.STATION,
        DestinationCategory.SOCIAL,
    ]
    for category in preferred:
        for item in item_results:
            if item.category == category and item.status in {
                FeasibilityStatus.OK,
                FeasibilityStatus.CAUTION,
            }:
                return f"まずは{item.destination_name}への短いリハーサルから始めてください。"
    if any(item.status == FeasibilityStatus.SUPPORT_NEEDED for item in item_results):
        return "家族や支援者と一緒に、支援が必要な場所を確認してください。"
    return "経路を確認できません。行き先や日時を見直してください。"
