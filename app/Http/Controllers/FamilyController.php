<?php

namespace App\Http\Controllers;

use App\Models\Family;
use Illuminate\Http\Request;
use Inertia\Inertia;

class FamilyController extends Controller
{
    public function index()
    {
        $families = Family::withCount('products')->orderBy('name')->get();

        return Inertia::render('Families/Index', [
            'families' => $families,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:families,name',
        ]);

        Family::create($validated);

        return redirect()->route('families.index')
            ->with('success', 'Family created successfully.');
    }

    public function update(Request $request, Family $family)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:families,name,' . $family->id,
        ]);

        $family->update($validated);

        return redirect()->route('families.index')
            ->with('success', 'Family updated successfully.');
    }

    public function destroy(Family $family)
    {
        if ($family->products()->count() > 0) {
            return redirect()->route('families.index')
                ->with('error', 'Cannot delete a family that has products.');
        }

        $family->delete();

        return redirect()->route('families.index')
            ->with('success', 'Family deleted successfully.');
    }
}
