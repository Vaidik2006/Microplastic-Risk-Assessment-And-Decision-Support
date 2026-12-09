"""Availability contract for the existing retrospective simulator; not a forecast."""
BASE = ['latitude_approx','longitude_approx','rainfall_mm','air_temperature_c','humidity_pct','wind_speed_m_s','solar_radiation_daily_mean','discharge_m3_s','flow_velocity_m_s','population_density_km2','untreated_sewage_mld','industrial_discharge_mld','urban_land_pct','agricultural_land_pct','forest_land_pct','ndvi','month_sin','month_cos']
WQ = ['water_temperature_c','ph','do_mg_l','bod_mg_l','turbidity_ntu','conductivity_us_cm','tds_mg_l']
FEATURES = BASE + WQ
TARGET = 'mp_concentration_particles_m3'
GROUPS = {
    'geography': BASE[:2],
    'weather': BASE[2:7],
    'hydrology': BASE[7:9],
    'human_pressure': BASE[9:12],
    'land_vegetation': BASE[12:16],
    'calendar': BASE[16:18],
    'water_quality': WQ,
}
RULES = {
    'geography': ('approximate site coordinates', 'known for catalogued sites'),
    'weather': ('historical meteorological inputs', 'weekly realized values; future availability not established'),
    'hydrology': ('simulated discharge and velocity', 'scenario inputs, not measured or operational forecasts'),
    'human_pressure': ('assumed scenario priors', 'conditional on supplied assumptions, not verified current statistics'),
    'land_vegetation': ('scenario land cover; NDVI provenance unverified', 'availability depends on source and timestamp'),
    'calendar': ('derived from week-start month', 'known in advance'),
    'water_quality': ('observed or imputed/replaced inputs', 'same-week values allowed retrospectively; publication lag not verified'),
}

def contract():
    return {
        'active_mode': 'retrospective_simulation',
        'modes': {
            'retrospective_simulation': {'supported': True, 'description': 'Historical scenario inputs and conditional sensitivity analysis.'},
            'same_week_estimation': {'supported': False, 'description': 'Requires timestamped inputs available at the declared prediction cutoff.'},
            'future_forecast': {'supported': False, 'description': 'Requires lagged or issue-time forecast inputs and separate evaluation.'},
        },
        'features': {f: {'group': g, 'source_status': RULES[g][0], 'availability': RULES[g][1]} for g, cols in GROUPS.items() for f in cols},
        'target': TARGET,
        'target_status': 'synthetic simulator output; not independently measured pollution',
        'limitations': 'Contract documents availability; it does not certify cell-level provenance, release timestamps, or absence of simulator circularity.',
    }

def validate_features(frame):
    missing = set(FEATURES) - set(frame.columns)
    if missing:
        raise ValueError(f'Missing model features: {sorted(missing)}')
    if frame[FEATURES].isna().any().any():
        raise ValueError('Missing values in model inputs')


def validate_mode(mode):
    if mode != 'retrospective_simulation':
        raise ValueError(f'Unsupported prediction mode: {mode}')
