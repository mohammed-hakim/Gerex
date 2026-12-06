<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductFeature;
use Illuminate\Database\Eloquent\Collection;
use RuntimeException;
use ZipArchive;

class XlsxProductExport
{
    public function download(Collection $products)
    {
        if (! class_exists(ZipArchive::class)) {
            throw new RuntimeException('The PHP zip extension is required to export Excel workbooks.');
        }

        $features = ProductFeature::query()->orderBy('name')->get();
        $headers = ['ID', 'Name', 'Family', 'Price', 'Visibility', 'Image URL'];
        foreach ($features as $feature) {
            $headers[] = $feature->name;
        }

        $rows = [$headers];
        foreach ($products as $product) {
            $values = $product->featureValues->keyBy('product_feature_id');
            $row = [
                $product->id,
                $product->name,
                $product->family?->name ?? '',
                $product->price ?? '',
                $product->is_active ? 'Visible' : 'Hidden',
                $product->image_link ?? '',
            ];
            foreach ($features as $feature) {
                $value = $values->get($feature->id);
                $row[] = match ($feature->type) {
                    'number' => $value?->value_number ?? '',
                    'date' => $value?->value_date?->format('Y-m-d') ?? '',
                    'boolean' => $value === null ? '' : ($value->value_boolean ? 'Yes' : 'No'),
                    'multiselect' => implode(', ', $value?->value_json ?? []),
                    default => $value?->value_text ?? '',
                };
            }
            $rows[] = $row;
        }

        $tempDir = storage_path('framework/cache');
        if (! is_dir($tempDir)) {
            @mkdir($tempDir, 0755, true);
        }
        $path = $tempDir.DIRECTORY_SEPARATOR.'gerex-export-'.bin2hex(random_bytes(8)).'.xlsx';

        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($path);
            throw new RuntimeException('Unable to create the Excel workbook.');
        }

        $zip->addFromString('[Content_Types].xml', $this->contentTypes());
        $zip->addFromString('_rels/.rels', $this->rootRelationships());
        $zip->addFromString('xl/workbook.xml', $this->workbook());
        $zip->addFromString('xl/_rels/workbook.xml.rels', $this->workbookRelationships());
        $zip->addFromString('xl/worksheets/sheet1.xml', $this->worksheet($rows));
        $zip->close();

        return response()->download($path, 'products-'.now()->format('Y-m-d-His').'.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ])->deleteFileAfterSend(true);
    }

    private function worksheet(array $rows): string
    {
        $xmlRows = '';
        foreach ($rows as $rowIndex => $row) {
            $xmlCells = '';
            foreach ($row as $columnIndex => $value) {
                $reference = $this->columnName($columnIndex + 1).($rowIndex + 1);
                if (is_int($value) || is_float($value) || (is_string($value) && is_numeric($value))) {
                    $xmlCells .= '<c r="'.$reference.'"><v>'.htmlspecialchars((string) $value, ENT_XML1, 'UTF-8').'</v></c>';
                } else {
                    $text = htmlspecialchars((string) $value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                    $xmlCells .= '<c r="'.$reference.'" t="inlineStr"><is><t xml:space="preserve">'.$text.'</t></is></c>';
                }
            }
            $xmlRows .= '<row r="'.($rowIndex + 1).'">'.$xmlCells.'</row>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<sheetData>'.$xmlRows.'</sheetData></worksheet>';
    }

    private function columnName(int $number): string
    {
        $name = '';
        while ($number > 0) {
            $remainder = ($number - 1) % 26;
            $name = chr(65 + $remainder).$name;
            $number = intdiv($number - 1, 26);
        }

        return $name;
    }

    private function contentTypes(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'</Types>';
    }

    private function rootRelationships(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private function workbook(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets><sheet name="Products" sheetId="1" r:id="rId1"/></sheets></workbook>';
    }

    private function workbookRelationships(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'</Relationships>';
    }
}
