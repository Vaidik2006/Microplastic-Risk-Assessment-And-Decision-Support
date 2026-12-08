import unittest
import pandas as pd
from feature_contract import contract, FEATURES, TARGET, validate_features, validate_mode

class FeatureContractTests(unittest.TestCase):
    def test_all_features(self):
        self.assertEqual(len(FEATURES), 25)
        self.assertEqual(len(set(FEATURES)), 25)
        self.assertEqual(set(contract()['features']), set(FEATURES))
        self.assertNotIn(TARGET, FEATURES)
        self.assertNotIn('mp_flux_particles_s', FEATURES)
    def test_modes(self):
        validate_mode('retrospective_simulation')
        for mode in ('same_week_estimation', 'future_forecast'):
            self.assertFalse(contract()['modes'][mode]['supported'])
            with self.assertRaises(ValueError):
                validate_mode(mode)
    def test_schema(self):
        frame = pd.DataFrame([{f: 1 for f in FEATURES}])
        validate_features(frame)
        with self.assertRaises(ValueError):
            validate_features(frame.drop(columns=FEATURES[0]))
        frame.loc[0, FEATURES[0]] = None
        with self.assertRaises(ValueError):
            validate_features(frame)

if __name__ == '__main__':
    unittest.main()
