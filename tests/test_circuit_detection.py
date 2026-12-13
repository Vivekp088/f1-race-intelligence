"""Automatic references must match the venue and explicit historical choice."""
import unittest
from unittest.mock import patch
import pandas as pd
from services.command_center_service import detected_circuit_geometry

class CircuitDetectionTests(unittest.TestCase):
    def setUp(self):
        detected_circuit_geometry.clear()
        self.info={'StartDate':'2026-11-06T12:00:00','Meeting':{'Location':'Test Circuit'}}

    @patch('services.command_center_service.circuit_geometry')
    @patch('services.fastf1_service.fastf1.get_event_schedule')
    def test_current_weekend_resolves_by_location(self,schedule,geometry):
        schedule.return_value=pd.DataFrame([{'Location':'Other Circuit','RoundNumber':1},{'Location':'TEST CIRCUIT','RoundNumber':2}])
        geometry.return_value=(pd.DataFrame({'X':[1,2],'Y':[3,4]}),pd.DataFrame())
        detected_circuit_geometry(self.info)
        schedule.assert_called_once_with(2026,include_testing=False)
        geometry.assert_called_once_with((2026,2,'FP1'),'Test Circuit',self.info['StartDate'],False)

    @patch('services.command_center_service.circuit_geometry')
    @patch('services.fastf1_service.fastf1.get_event_schedule')
    def test_previous_year_requires_explicit_choice(self,schedule,geometry):
        schedule.return_value=pd.DataFrame([{'Location':'Test Circuit','RoundNumber':2}])
        geometry.return_value=(pd.DataFrame(),pd.DataFrame())
        detected_circuit_geometry(self.info,True)
        schedule.assert_called_once_with(2025,include_testing=False)
        geometry.assert_called_once_with((2025,2,'R'),'Test Circuit',self.info['StartDate'],True)

    @patch('services.command_center_service.circuit_geometry')
    @patch('services.fastf1_service.fastf1.get_event_schedule')
    def test_unmatched_venue_never_loads_another_track(self,schedule,geometry):
        schedule.return_value=pd.DataFrame([{'Location':'Other Circuit','RoundNumber':1}])
        with self.assertRaisesRegex(ValueError,'No matching circuit'):
            detected_circuit_geometry(self.info)
        geometry.assert_not_called()
